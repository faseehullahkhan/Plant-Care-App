import React, { lazy, Suspense, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { Plant, AiHealthReport, GrowthEntry, PlantCareProfile, PlantSpot, Reminder } from './types';
import { getPlantCareInfo, getAiHealthCheck, identifyPlant } from './services/geminiService';
import { PlantCard } from './components/PlantCard';
import { Header } from './components/Header';
import { PlusIcon, SortIcon } from './components/Icons';
import { DaylightHero } from './components/DaylightHero';
import { useAuth } from './contexts/AuthContext';
import { playClick, playDelete, playSuccess } from './utils/soundManager';
import { RemindersPanel } from './components/RemindersPanel';
import { InstallBanner } from './components/InstallBanner';
import { WeatherCard } from './components/WeatherCard';
import { loadKarachiWeather, karachiDate, DayWeather } from './services/weatherService';
import { dayFor } from './supabase/functions/push-reminders/weatherRules';
import { refreshPushSubscription } from './utils/push';
import { getReminders, sendDueNotifications } from './utils/reminders';
import * as plantsRepo from './services/plantsRepo';
import * as offline from './services/offlineStore';
import { useOnline } from './utils/useOnline';
import { OfflineBar } from './components/OfflineBar';
import { TabBar } from './components/TabBar';
import { Toast } from './components/Toast';
import { MusicIcon, SparklesIcon, UndoIcon, WaterDropIcon } from './components/Icons';
import { newVersionSaved } from './utils/update';
import { musicIsOn, setMusicOn, startMusic } from './utils/ambientMusic';
import { shrinkPhoto } from './utils/photo';
import { hideSplash } from './utils/splash';
import { LoaderIcon } from './components/Icons';
import { healthChecksLeft, loadPlanStatus, loadSavedPlanStatus } from './services/planService';
import { Page, PaymentOverview, PlanStatus } from './types';
import { formatDate, loadPaymentOverview } from './services/paymentService';

// Everything except the garden is loaded separately, so the first screen opens fast.
// The rest is fetched quietly right after, so later taps are instant too.
const pages = {
  addPlant: () => import('./components/AddPlantModal'),
  healthCheck: () => import('./components/AIHealthCheckModal'),
  details: () => import('./components/PlantDetailModal'),
  explore: () => import('./components/ExplorePlants'),
  nurseries: () => import('./components/Nurseries'),
  plans: () => import('./components/PlansPage'),
  settings: () => import('./components/settings/SettingsPage'),
};
const AdminPayments = lazy(() => import('./components/AdminPayments').then(m => ({ default: m.AdminPayments }))); // owner only
const AddPlantModal = lazy(() => pages.addPlant().then(m => ({ default: m.AddPlantModal })));
const AIHealthCheckModal = lazy(() => pages.healthCheck().then(m => ({ default: m.AIHealthCheckModal })));
const PlantDetailModal = lazy(() => pages.details().then(m => ({ default: m.PlantDetailModal })));
const ExplorePlants = lazy(() => pages.explore().then(m => ({ default: m.ExplorePlants })));
const Nurseries = lazy(() => pages.nurseries().then(m => ({ default: m.Nurseries })));
const PlansPage = lazy(() => pages.plans().then(m => ({ default: m.PlansPage })));
const SettingsPage = lazy(() => pages.settings().then(m => ({ default: m.SettingsPage })));
const AuthPage = lazy(() => import('./components/auth/AuthPage').then(m => ({ default: m.AuthPage })));
const SetNewPasswordForm = lazy(() => import('./components/auth/SetNewPasswordForm').then(m => ({ default: m.SetNewPasswordForm })));

const PageLoading = () => (
  <div className="flex justify-center py-24"><LoaderIcon className="w-8 h-8 animate-spin text-green-600" /></div>
);

/** Removes the opening screen once the page next to it is really there. */
const OpeningDone = () => {
  useEffect(hideSplash, []);
  return null;
};

type SortOrder = 'default' | 'watering';

// Helper function to convert File to base64 and get its mime type for the API
const fileToBase64 = (file: File): Promise<{data: string, mimeType: string}> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64String = result.split(',')[1];
      resolve({ data: base64String, mimeType: file.type });
    };
    reader.onerror = error => reject(error);
  });
};

// Helper function to convert File to a base64 data URL for display
const fileToDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
};

const calculateDaysUntilWatering = (plant: Plant): number => {
    const lastWateredDate = new Date(plant.lastWatered);
    const nextWatering = new Date(lastWateredDate);
    nextWatering.setDate(lastWateredDate.getDate() + plant.wateringFrequency);

    const today = new Date();
    today.setHours(0, 0, 0, 0); // Normalize today's date
    
    // Create a normalized nextWatering date for diff calculation without affecting the time for display
    const nextWateringForDiff = new Date(nextWatering);
    nextWateringForDiff.setHours(0, 0, 0, 0);

    const diffTime = nextWateringForDiff.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};


const App: React.FC = () => {
  const { currentUser, isPasswordRecovery } = useAuth();
  const [plants, setPlants] = useState<Plant[]>([]);
  const [plantsLoading, setPlantsLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const plantsRef = useRef<Plant[]>([]);
  plantsRef.current = plants;
  // Offline support (see services/offlineStore.ts)
  const online = useOnline();
  const [plantsOwner, setPlantsOwner] = useState<string | null>(null); // whose plants are on screen
  const [showingSaved, setShowingSaved] = useState(false);             // could not reach the server
  const [pending, setPending] = useState(0);                           // plants with unsent changes
  const changeCount = useRef(0);                                       // goes up with every change
  const deletingIds = useRef(new Set<string>());
  const [planStatus, setPlanStatus] = useState<PlanStatus | null>(null);
  const [payment, setPayment] = useState<PaymentOverview | null>(null);
  const [plansNotice, setPlansNotice] = useState<string | null>(null);
  const [isAddModalOpen, setAddModalOpen] = useState(false);
  const [isHealthCheckModalOpen, setHealthCheckModalOpen] = useState(false);
  const [healthCheckImageUrl, setHealthCheckImageUrl] = useState<string | null>(null);
  const [selectedPlant, setSelectedPlant] = useState<Plant | null>(null);
  const [detailedPlant, setDetailedPlant] = useState<Plant | null>(null);
  const [healthReport, setHealthReport] = useState<AiHealthReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [sortOrder, setSortOrder] = useState<SortOrder>('default');

  // A new version was saved in the background (public/sw.js): offer to switch to it
  const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => { if (e.data?.type === 'peave-updated') setUpdateReady(true); };
    navigator.serviceWorker?.addEventListener('message', onMessage);
    // The message can come before the app is listening, so also look for ourselves a little later
    const timer = setTimeout(() => { newVersionSaved().then(ready => { if (ready) setUpdateReady(true); }); }, 5000);
    return () => { clearTimeout(timer); navigator.serviceWorker?.removeEventListener('message', onMessage); };
  }, []);

  // Load this user's plants from Supabase when they log in
  const userId = currentUser?.id;
  const userEmail = currentUser?.email;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  /** Send waiting changes, then load the newest plants. */
  const syncPlants = useCallback(async () => {
    if (!userId) return;
    try {
      const refused = await offline.flushPending(userId);
      if (refused) setSyncError(refused);
      let loaded: Plant[];
      let before: number;
      do { // if the user changed something while we were loading, that copy is already old
        before = changeCount.current;
        loaded = await plantsRepo.loadPlants();
      } while (before !== changeCount.current && userIdRef.current === userId);
      if (userIdRef.current !== userId) return;
      setPlants(offline.applyPending(userId, loaded.filter(p => !deletingIds.current.has(p.id))));
      setPlantsOwner(userId);
      setShowingSaved(false);
    } finally {
      if (userIdRef.current === userId) setPending(offline.pendingCount(userId));
    }
  }, [userId]);

  useEffect(() => {
    if (!userId || !userEmail) {
      setPlants([]); // logged out
      setPlantsOwner(null);
      setShowingSaved(false);
      setPending(0);
      return;
    }
    let cancelled = false;
    (async () => {
      setPlantsLoading(true);
      setSyncError(null);
      setPending(offline.pendingCount(userId));
      // Show the garden saved on this device straight away, then refresh it from the internet
      const saved = await offline.loadSavedPlants(userId);
      if (cancelled) return;
      if (saved) {
        setPlants(offline.applyPending(userId, saved));
        setPlantsOwner(userId);
        setPlantsLoading(false);
      }
      try {
        // One-time: move plants saved in this browser by the old offline version into the cloud
        await plantsRepo.importLocalPlants(userEmail).catch(err => console.warn('Import of old plants failed', err));
        await syncPlants();
      } catch (err) {
        if (cancelled) return;
        if (saved) setShowingSaved(true);
        else setSyncError(err instanceof Error ? err.message : 'Could not load your plants.');
      } finally {
        if (!cancelled) setPlantsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [userId, userEmail, syncPlants]);

  // Keep the copy on this device up to date
  useEffect(() => {
    if (userId && plantsOwner === userId) offline.savePlants(userId, plants);
  }, [userId, plantsOwner, plants]);

  // Back online (or back in the app): catch up. While something is waiting, also try every minute.
  const needsSync = showingSaved || pending > 0;
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!online) { wasOffline.current = true; return; }
    if (!userId) return;
    const sync = () => { syncPlants().catch(() => undefined); };
    if (wasOffline.current) { wasOffline.current = false; sync(); refreshPlanStatus(); }
    if (!needsSync) return;
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(sync, 60 * 1000);
    return () => { document.removeEventListener('visibilitychange', onVisible); clearInterval(timer); };
  }, [online, userId, needsSync, syncPlants]);

  // Soft background tune (off switch at the top and in Settings), and the other pages in the background
  const [musicNote, setMusicNote] = useState(false);
  const closeMusicNote = useCallback(() => setMusicNote(false), []);
  useEffect(() => {
    if (!userId) return;
    const stop = startMusic();
    const preload = setTimeout(() => Object.values(pages).forEach(load => load().catch(() => undefined)), 2500);
    // The first time, say where the sound comes from
    const onFirstTap = () => {
      if (!musicIsOn() || localStorage.getItem('peave_music_note')) return;
      localStorage.setItem('peave_music_note', '1');
      setMusicNote(true);
    };
    window.addEventListener('pointerup', onFirstTap, { once: true });
    return () => { stop(); clearTimeout(preload); window.removeEventListener('pointerup', onFirstTap); };
  }, [userId]);

  // Keep this device's push subscription saved for the logged-in user (browsers sometimes renew it)
  useEffect(() => {
    if (!userId) return;
    refreshPushSubscription().catch(err => console.warn('Push refresh failed', err));
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'peave-push-resubscribe') refreshPushSubscription().catch(() => undefined);
    };
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
  }, [userId]);

  // Plan + usage (for limits and the Plans page)
  const refreshPlanStatus = useCallback(() => {
    if (!userId) return;
    loadPlanStatus(userId).then(setPlanStatus).catch(err => console.warn('Could not load plan', err));
    loadPaymentOverview().then(o => { if (userIdRef.current === userId) setPayment(o); }).catch(err => console.warn('Could not load payments', err));
  }, [userId]);
  useEffect(() => {
    setPlanStatus(userId ? loadSavedPlanStatus(userId) : null); // last known plan, until the newest arrives
    setPayment(null);
    refreshPlanStatus();
  }, [userId, refreshPlanStatus]);
  // Coming back to the app: a waiting payment may have been approved (or a new one sent to the owner)
  const watchPayments = payment?.isAdmin || payment?.latest?.status === 'pending';
  useEffect(() => {
    if (!watchPayments) return;
    const onVisible = () => { if (document.visibilityState === 'visible') refreshPlanStatus(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [watchPayments, refreshPlanStatus]);

  const goToPlans = useCallback((notice: string | null = null) => {
    setPlansNotice(notice);
    setAddModalOpen(false);
    setCurrentPage('plans');
  }, []);

  // Open "Add plant", or explain the limit if the plan is full
  const openAddPlant = useCallback(() => {
    if (!navigator.onLine) {
      setSyncError('Adding a plant needs internet. Please try again when you are connected.');
      return;
    }
    const limit = planStatus?.plan.plantLimit;
    if (planStatus && limit !== null && limit !== undefined && plantsRef.current.length >= limit) {
      goToPlans(`Your ${planStatus.plan.name} plan allows ${limit} plants. Upgrade to add more.`);
      return;
    }
    setAddModalOpen(true);
  }, [planStatus, goToPlans]);

  /**
   * Change one plant: update the screen straight away, then save to the database.
   * Without internet the change waits on this device and is sent later.
   */
  const changePlant = useCallback((plantId: string, compute: (p: Plant) => offline.Changes) => {
    const before = plantsRef.current.find(p => p.id === plantId);
    if (!before || !userId) return;
    const allChanges = compute(before);
    const { undone: _undone, ...changes } = allChanges;
    changeCount.current++;
    const apply = (list: Plant[]) => list.map(p => (p.id === plantId ? { ...p, ...changes } : p));
    setPlants(apply);
    setDetailedPlant(prev => (prev && prev.id === plantId ? { ...prev, ...changes } : prev));

    if (offline.queueChange(userId, plantId, allChanges)) {
      if (!navigator.onLine) { setPending(offline.pendingCount(userId)); return; }
      offline.flushPending(userId).then(refused => {
        if (userIdRef.current !== userId) return;
        setPending(offline.pendingCount(userId));
        if (refused) { setSyncError(refused); syncPlants().catch(() => undefined); }
      });
      return;
    }
    // This browser can't store changes: save directly, and undo if that fails
    plantsRepo.updatePlant(plantId, changes).catch(err => {
      setSyncError(err instanceof Error ? err.message : 'Could not save your change.');
      setPlants(list => list.map(p => (p.id === plantId ? before : p)));
    });
  }, [userId, syncPlants]);

  // Checked before the user picks a photo; the server enforces the same limits
  const canHealthCheck = useCallback(() => {
    if (!planStatus || healthChecksLeft(planStatus) > 0) return true;
    const { plan, scansUsedThisMonth } = planStatus;
    goToPlans(scansUsedThisMonth >= plan.monthlyScans
      ? `You've used all ${plan.monthlyScans} AI scans on the ${plan.name} plan this month. They reset on the 1st.`
      : `You've used all ${plan.monthlyHealthChecks} AI health checks on the ${plan.name} plan this month. They reset on the 1st. Upgrade for more.`);
    return false;
  }, [planStatus, goToPlans]);

  const handleHealthCheck = useCallback(async (plant: Plant, imageFile: File) => {
    setSelectedPlant(plant);
    setHealthReport(null);
    setError(null);
    
    setHealthCheckModalOpen(true);
    setIsLoading(true);
    
    try {
      const photo = await shrinkPhoto(imageFile); // small photo: faster on mobile data
      setHealthCheckImageUrl(await fileToDataUrl(photo));
      const imageData = await fileToBase64(photo);
      const reportData = await getAiHealthCheck(plant, imageData);
      setHealthReport(reportData);
    } catch (err) {
       const errorMessage = err instanceof Error ? err.message : 'Failed to get AI Health Check. Please try again.';
      setError(errorMessage);
      console.error(err);
      setHealthReport(null);
    } finally {
      setIsLoading(false);
      refreshPlanStatus();
    }
  }, [refreshPlanStatus]);

  // "Identify with AI": photo -> name, condition and full care profile
  const handleIdentifyPlant = useCallback(async (imageFile: File) => {
    const imageData = await fileToBase64(imageFile);
    try {
      return await identifyPlant(imageData);
    } finally {
      refreshPlanStatus(); // a scan was used
    }
  }, [refreshPlanStatus]);

  const handleAddPlant = useCallback(async (
    plantName: string,
    imageFile: File,
    lastWateredDate: string,
    profile?: PlantCareProfile & { condition?: string },
    spot?: PlantSpot,
  ) => {
    setIsLoading(true);
    setError(null);
    try {
      // If the AI already identified this plant, reuse that result (saves an AI call).
      // If the AI can't help right now (busy or daily limit), still add the plant with safe defaults.
      let careInfo: PlantCareProfile;
      try {
        careInfo = profile ?? await getPlantCareInfo(plantName);
      } catch (aiError) {
        console.warn('Care info unavailable, using defaults', aiError);
        careInfo = { wateringFrequency: 5, sunlight: 'Bright, indirect light', temperature: '18-32°C' };
      }

      // Save to the database and upload the photo to private storage
      const newPlant = await plantsRepo.addPlant({
        name: plantName,
        wateringFrequency: careInfo.wateringFrequency,
        sunlight: careInfo.sunlight,
        temperature: careInfo.temperature,
        scientificName: careInfo.scientificName,
        placement: careInfo.placement,
        companionPlants: careInfo.companionPlants,
        history: careInfo.history,
        rotateEveryDays: careInfo.rotateEveryDays,
        repotEveryMonths: careInfo.repotEveryMonths,
        condition: profile?.condition,
        spot,
        lastWatered: new Date(lastWateredDate).toISOString(),
        wateringHistory: [new Date(lastWateredDate).toISOString()],
        notes: '',
      }, imageFile);

      changeCount.current++;
      setPlants(prevPlants => [...prevPlants.filter(p => p.id !== newPlant.id), newPlant]);
      setAddModalOpen(false);
      playSuccess();
      refreshPlanStatus();
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add plant. Please try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [refreshPlanStatus]);

  // Watering, with a few seconds to undo a wrong tap
  const [watered, setWatered] = useState<{ time: string; plants: Plant[] } | null>(null);
  useEffect(() => setWatered(null), [userId]);
  const closeUndo = useCallback(() => setWatered(null), []);

  const handleWaterPlants = useCallback((plantIds: string[]) => {
    const before = plantsRef.current.filter(p => plantIds.includes(p.id));
    if (!before.length) return;
    const time = new Date().toISOString();
    before.forEach(plant => changePlant(plant.id, p => ({
      lastWatered: time,
      // Newest first; keep the last 10 waterings
      wateringHistory: [time, ...(p.wateringHistory?.length ? p.wateringHistory : [p.lastWatered])].slice(0, 10),
    })));
    setWatered({ time, plants: before });
    playClick();
  }, [changePlant]);
  const handleWaterPlant = useCallback((plantId: string) => handleWaterPlants([plantId]), [handleWaterPlants]);

  const undoWatering = useCallback(() => {
    watered?.plants.forEach(old => changePlant(old.id, () => ({
      lastWatered: old.lastWatered,
      wateringHistory: old.wateringHistory,
      undone: [watered.time],
    })));
    setWatered(null);
  }, [watered, changePlant]);

  // Reminders: "Done" on rotate / repot just records today's date
  const handleReminderDone = useCallback((reminder: Reminder) => {
    if (reminder.type === 'water') {
      handleWaterPlant(reminder.plantId);
      return;
    }
    const now = new Date().toISOString();
    changePlant(reminder.plantId, () => (reminder.type === 'rotate' ? { lastRotated: now } : { lastRepotted: now }));
    playClick();
  }, [handleWaterPlant, changePlant]);

  const handleUpdatePlantNotes = useCallback((plantId: string, notes: string) => {
    changePlant(plantId, () => ({ notes }));
  }, [changePlant]);

  const handleUpdatePlantNickname = useCallback((plantId: string, nickname: string) => {
    const trimmed = nickname.trim();
    changePlant(plantId, () => ({ nickname: trimmed || undefined }));
    playClick();
  }, [changePlant]);

  const handleUpdatePlantSpot = useCallback((plantId: string, spot: PlantSpot | undefined) => {
    changePlant(plantId, () => ({ spot }));
    playClick();
  }, [changePlant]);

  const handleDeletePlant = useCallback((plantId: string) => {
    const plant = plantsRef.current.find(p => p.id === plantId);
    if (!plant) return;
    changeCount.current++;
    deletingIds.current.add(plantId);
    setPlants(prev => prev.filter(p => p.id !== plantId));
    plantsRepo.deletePlant(plant).then(() => {
      if (!userId) return;
      offline.dropChanges(userId, plantId);
      setPending(offline.pendingCount(userId));
    }).catch(err => {
      setSyncError(err instanceof Error ? err.message : 'Could not delete the plant.');
      setPlants(prev => [...prev.filter(p => p.id !== plantId), plant]);
    }).finally(() => {
      changeCount.current++;
      deletingIds.current.delete(plantId);
    });
    playDelete();
  }, [userId]);

  const handleAddGrowthEntry = useCallback((plantId: string, entry: Omit<GrowthEntry, 'id'>) => {
    const newEntry: GrowthEntry = { id: crypto.randomUUID(), ...entry };
    changePlant(plantId, p => ({
      growthHistory: [...(p.growthHistory || []), newEntry].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    }));
    playClick();
  }, [changePlant]);

  const closeHealthCheckModal = () => {
    setHealthCheckModalOpen(false);
    setSelectedPlant(null);
    setHealthReport(null);
    setError(null);
    setHealthCheckImageUrl(null);
  };

  // Karachi weather (refreshed hourly on the server); reload every 30 minutes while Peave is open
  const [weatherDays, setWeatherDays] = useState<DayWeather[]>([]);
  useEffect(() => {
    if (!userId) return;
    const load = () => loadKarachiWeather().then(w => setWeatherDays(w.days)).catch(() => undefined);
    load();
    const timer = setInterval(load, 30 * 60 * 1000);
    return () => clearInterval(timer);
  }, [userId]);
  const todayWeather = dayFor(weatherDays, karachiDate());
  const tomorrowWeather = dayFor(weatherDays, karachiDate(new Date(Date.now() + 24 * 60 * 60 * 1000)));

  const reminders = useMemo(() => getReminders(plants, todayWeather), [plants, todayWeather]);

  // Send browser notifications for due tasks now, and re-check every 30 minutes while the app is open
  useEffect(() => {
    sendDueNotifications(reminders);
    const timer = setInterval(() => sendDueNotifications(getReminders(plants, todayWeather)), 30 * 60 * 1000);
    return () => clearInterval(timer);
  }, [reminders, plants, todayWeather]);

  const sortedPlants = useMemo(() => {
    if (sortOrder === 'watering') {
      return [...plants].sort((a, b) => {
        return calculateDaysUntilWatering(a) - calculateDaysUntilWatering(b);
      });
    }
    return plants; // Default order is the order of addition
  }, [plants, sortOrder]);


  const renderDashboard = () => {
    if (plantsLoading) {
      return (
        <div className="flex flex-col items-center justify-center py-24 text-gray-500 dark:text-gray-400">
          <LoaderIcon className="w-8 h-8 animate-spin text-green-600" />
          <p className="mt-3">Loading your garden…</p>
        </div>
      );
    }
    const firstName = currentUser?.name.split(' ')[0] || 'friend';

    if (plants.length === 0) {
      return (
        <>
          <DaylightHero firstName={firstName} plants={[]} reminders={[]} onAddPlant={openAddPlant} onWater={handleWaterPlant} onOpenPlant={setDetailedPlant} />
          <InstallBanner />
          <WeatherCard today={todayWeather} tomorrow={tomorrowWeather} />
        </>
      );
    }

    return (
      <div>
        <DaylightHero firstName={firstName} plants={plants} reminders={reminders} onAddPlant={openAddPlant} onWater={handleWaterPlant} onOpenPlant={setDetailedPlant} />
        <InstallBanner />
        <WeatherCard today={todayWeather} tomorrow={tomorrowWeather} />
        <RemindersPanel reminders={reminders} onDone={handleReminderDone} onWaterAll={handleWaterPlants} onOpenSettings={() => setCurrentPage('settings')} />
        <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
          <div>
            <h2 className="text-3xl font-extrabold text-gray-900 dark:text-gray-100">Your plants</h2>
            {planStatus && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <button onClick={() => goToPlans()} className="px-3 py-1 rounded-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-semibold hover:opacity-90">
                  {planStatus.plan.name} plan
                </button>
                <span className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-300">
                  {plants.length} of {planStatus.plan.plantLimit ?? 'unlimited'} plants
                </span>
                <span className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-300">
                  {Math.max(0, planStatus.plan.monthlyScans - planStatus.scansUsedThisMonth)} AI scans left this month
                </span>
                {planStatus.plan.monthlyHealthChecks != null && (
                  <span className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-300">
                    {healthChecksLeft(planStatus)} health {healthChecksLeft(planStatus) === 1 ? 'check' : 'checks'} left
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSortOrder(prev => (prev === 'default' ? 'watering' : 'default'))}
              className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-300 font-semibold rounded-lg shadow-sm border border-gray-300 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-all duration-300"
            >
              <SortIcon className="w-5 h-5" />
              <span>{sortOrder === 'default' ? 'Thirstiest first' : 'Oldest first'}</span>
            </button>
             <button
                onClick={openAddPlant}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white font-semibold rounded-lg shadow-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-all duration-300 transform hover:scale-105"
            >
                <PlusIcon className="w-5 h-5" />
                <span>Add plant</span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {sortedPlants.map((plant, i) => (
            <div key={plant.id} className="sprout" style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}>
            <PlantCard
              key={plant.id}
              plant={plant}
              onWater={handleWaterPlant}
              onHealthCheck={handleHealthCheck}
              canHealthCheck={canHealthCheck}
              onDelete={handleDeletePlant}
              onUpdateNotes={handleUpdatePlantNotes}
              onViewDetails={() => setDetailedPlant(plant)}
            />
            </div>
          ))}
        </div>
      </div>
    );
  }
  
  const planEndsSoon = !!payment?.expiresAt && planStatus?.plan.id !== 'free' && payment.latest?.status !== 'pending'
    && new Date(payment.expiresAt).getTime() - Date.now() < 4 * 24 * 60 * 60 * 1000;

  const renderPage = () => {
    switch(currentPage) {
        case 'dashboard':
            return renderDashboard();
        case 'explore':
            return <ExplorePlants />;
        case 'nurseries':
            return <Nurseries />;
        case 'plans':
            return userId ? (
              <PlansPage
                userId={userId}
                status={planStatus}
                plantCount={plants.length}
                payment={payment}
                notice={plansNotice}
                onStatusChange={refreshPlanStatus}
              />
            ) : null;
        case 'payments':
            return payment?.isAdmin ? <AdminPayments payment={payment} onChange={refreshPlanStatus} /> : renderDashboard();
        case 'settings':
            return <SettingsPage />;
        default:
            return renderDashboard();
    }
  }

  if (isPasswordRecovery) {
    return <Suspense fallback={<PageLoading />}><SetNewPasswordForm /><OpeningDone /></Suspense>;
  }

  if (!currentUser) {
    return <Suspense fallback={<PageLoading />}><AuthPage /><OpeningDone /></Suspense>;
  }

  return (
    <div className="min-h-screen">
      <OpeningDone />
      <Header
        currentPage={currentPage}
        onNavigate={(page) => { setPlansNotice(null); setCurrentPage(page); }}
        today={todayWeather}
        waitingPayments={payment?.isAdmin ? payment.waiting : null}
      />
      
      <main className="px-4 pt-9 pb-28 sm:px-6 sm:pt-8 lg:px-8 max-w-7xl mx-auto">
        <OfflineBar offline={!online || showingSaved} pendingCount={pending} />
        {payment && payment.isAdmin && payment.waiting > 0 && currentPage !== 'payments' && (
          <button onClick={() => setCurrentPage('payments')} className="mb-6 w-full text-left p-4 rounded-[20px] bg-green-600 text-white font-bold">
            {payment.waiting} {payment.waiting === 1 ? 'payment' : 'payments'} to check. Open
          </button>
        )}
        {currentPage === 'dashboard' && planEndsSoon && payment?.expiresAt && (
          <button onClick={() => goToPlans()} className="mb-6 w-full text-left p-4 rounded-[20px] bg-amber-50 dark:bg-amber-900/30 text-amber-900 dark:text-amber-100 text-sm">
            <span className="font-bold">Your {planStatus?.plan.name} plan {new Date(payment.expiresAt) > new Date() ? 'ends' : 'ended'} on {formatDate(payment.expiresAt)}.</span> Tap to renew. Your plants stay safe either way.
          </button>
        )}
        {syncError && (
          <div className="mb-6 flex items-start justify-between gap-3 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm">
            <span>
              {syncError}
              {/upgrade/i.test(syncError) && (
                <button onClick={() => { setSyncError(null); goToPlans(); }} className="ml-2 font-semibold underline">See plans</button>
              )}
            </span>
            <button onClick={() => setSyncError(null)} className="font-semibold hover:underline shrink-0">Dismiss</button>
          </div>
        )}
        <div key={currentPage} className="page-in"><Suspense fallback={<PageLoading />}>{renderPage()}</Suspense></div>
      </main>

      <TabBar currentPage={currentPage} onNavigate={(page) => { setPlansNotice(null); setCurrentPage(page); window.scrollTo(0, 0); }} onAddPlant={openAddPlant} />
      {watered ? (
        <Toast
          key={watered.time}
          icon={<WaterDropIcon className="w-5 h-5" />}
          message={watered.plants.length === 1 ? `${watered.plants[0].nickname || watered.plants[0].name} watered` : `${watered.plants.length} plants watered`}
          action={<><UndoIcon className="w-4 h-4" /> Undo</>}
          onAction={undoWatering}
          onClose={closeUndo}
        />
      ) : updateReady ? (
        <Toast key="update" icon={<SparklesIcon className="w-5 h-5" />} message="A new version is ready" action="Refresh" onAction={() => window.location.reload()} />
      ) : musicNote && (
        <Toast key="music" icon={<MusicIcon className="w-5 h-5" />} message="Soft music is on" action="Turn off" onAction={() => { setMusicOn(false); setMusicNote(false); }} onClose={closeMusicNote} />
      )}

      <Suspense fallback={null}>
      {isAddModalOpen && (
        <AddPlantModal
          onClose={() => setAddModalOpen(false)}
          onAddPlant={handleAddPlant}
          onIdentify={handleIdentifyPlant}
          onSeePlans={() => goToPlans()}
          isLoading={isLoading}
          error={error}
        />
      )}
      
      {isHealthCheckModalOpen && selectedPlant && (
        <AIHealthCheckModal
          plant={selectedPlant}
          reportData={healthReport}
          isLoading={isLoading}
          onClose={closeHealthCheckModal}
          error={error}
          onUpdateNotes={handleUpdatePlantNotes}
          imagePreviewUrl={healthCheckImageUrl}
        />
      )}

      {detailedPlant && (
        <PlantDetailModal
          plant={detailedPlant}
          onClose={() => setDetailedPlant(null)}
          onAddGrowthEntry={handleAddGrowthEntry}
          onUpdateNickname={handleUpdatePlantNickname}
          onUpdateSpot={handleUpdatePlantSpot}
        />
      )}
      </Suspense>
    </div>
  );
};

export default App;