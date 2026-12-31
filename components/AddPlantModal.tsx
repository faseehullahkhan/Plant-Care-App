import React, { useState, useEffect, useRef } from 'react';
import { SpotPicker } from './SpotPicker';
import { shrinkPhoto } from '../utils/photo';
import { LeafIcon, XIcon, LoaderIcon, SparklesIcon, WaterDropIcon, SunIcon, ThermometerIcon } from './Icons';
import { PlantCareProfile, PlantIdentification, PlantSpot } from '../types';

interface AddPlantModalProps {
  onClose: () => void;
  onAddPlant: (plantName: string, imageFile: File, lastWatered: string, profile?: PlantCareProfile & { condition?: string }, spot?: PlantSpot) => Promise<void>;
  onIdentify: (imageFile: File) => Promise<PlantIdentification>;
  onSeePlans?: () => void;
  isLoading: boolean;
  error: string | null;
}

export const AddPlantModal: React.FC<AddPlantModalProps> = ({ onClose, onAddPlant, onIdentify, onSeePlans, isLoading, error }) => {
  const [plantName, setPlantName] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [lastWateredDate, setLastWateredDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [spot, setSpot] = useState<PlantSpot | undefined>(undefined);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [identification, setIdentification] = useState<PlantIdentification | null>(null);
  const [isIdentifying, setIsIdentifying] = useState(false);
  const [identifyError, setIdentifyError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(imageFile);
    setPreviewUrl(objectUrl);

    // Cleanup the object URL
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const busy = isLoading || isIdentifying;

  const handleIdentify = async () => {
    if (!imageFile) return;
    setIsIdentifying(true);
    setIdentifyError(null);
    setIdentification(null);
    try {
      const result = await onIdentify(imageFile);
      if (!result.isPlant) {
        setIdentifyError(result.notPlantMessage || "This doesn't look like a plant. Try a clearer photo.");
      } else {
        setIdentification(result);
        setPlantName(result.name);
      }
    } catch (err) {
      setIdentifyError(err instanceof Error ? err.message : 'Could not identify the plant. Please try again.');
    } finally {
      setIsIdentifying(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = plantName.trim();
    if (!name || !imageFile || !lastWateredDate) return;
    // Reuse the AI result only if the user kept the identified name (saves a second AI call).
    const profile = identification && identification.name.toLowerCase() === name.toLowerCase() ? identification : undefined;
    onAddPlant(name, imageFile, lastWateredDate, profile, spot);
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same photo can be chosen again
    if (!file) return;
    setIdentification(null);
    setIdentifyError(null);
    try {
      setImageFile(await shrinkPhoto(file)); // small photo: fast upload, no hidden location
    } catch (err) {
      setIdentifyError(err instanceof Error ? err.message : 'This photo could not be opened.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 sm:p-4 animate-fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-t-[28px] sm:rounded-[28px] shadow-2xl w-full max-w-md max-h-[94dvh] flex flex-col transform transition-all animate-fade-in-up">
        <div className="flex justify-between items-center px-5 py-4 border-b border-gray-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <LeafIcon className="w-6 h-6 text-green-600" />
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Add a plant</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-slate-700">
            <XIcon className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
          <div className="p-5 sm:p-6 space-y-6 overflow-y-auto">
            {/* Step 1: photo */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                1. Plant photo
              </label>
              <div className="mt-1">
                {previewUrl ? (
                  <div className="relative group">
                    <img src={previewUrl} alt="Plant preview" className="w-full h-48 object-cover rounded-lg" />
                    {isIdentifying && (
                      <div className="absolute inset-0 overflow-hidden rounded-lg pointer-events-none" aria-hidden="true">
                        <div className="scan-line absolute inset-x-0 h-12 border-b-2 border-lime-300 bg-gradient-to-b from-transparent to-lime-300/50" />
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-end justify-end p-2 transition-opacity rounded-lg [@media(hover:hover)]:opacity-0 group-hover:!opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setImageFile(null);
                          setIdentification(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-white text-sm bg-black/50 px-3 py-1 rounded-md"
                      >
                        Change Photo
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 dark:border-slate-600 border-dashed rounded-md cursor-pointer hover:border-green-500 dark:hover:border-green-600 transition-colors"
                  >
                    <div className="space-y-1 text-center">
                      <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                        <path
                          d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8"
                          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                        />
                      </svg>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Take or choose a photo</p>
                      <p className="text-xs text-gray-500">Don't know the name? Peave's AI will tell you.</p>
                    </div>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="image/png, image/jpeg, image/webp"
                  onChange={handleImageChange}
                />
              </div>
            </div>

            {/* Step 2: AI identification */}
            {imageFile && !identification && (
              <button
                type="button"
                onClick={handleIdentify}
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-60"
              >
                {isIdentifying ? <LoaderIcon className="w-5 h-5 animate-spin" /> : <SparklesIcon className="w-5 h-5" />}
                {isIdentifying ? 'Looking at your plant…' : 'Identify with AI'}
              </button>
            )}
            {imageFile && !identification && (
              <p className="!mt-1 text-xs text-gray-500 dark:text-gray-400">The photo is sent to Google's AI, so keep people and private things out of it.</p>
            )}
            {identifyError && (
              <p className="text-amber-600 dark:text-amber-400 text-sm">
                {identifyError}
                {onSeePlans && /upgrade/i.test(identifyError) && (
                  <button type="button" onClick={onSeePlans} className="ml-2 font-semibold underline">See plans</button>
                )}
              </p>
            )}

            {identification && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-900/20 p-4 space-y-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-gray-800 dark:text-gray-100 text-base">{identification.name}</p>
                    {identification.scientificName && <p className="italic text-gray-500 dark:text-gray-400">{identification.scientificName}</p>}
                  </div>
                  <span className="shrink-0 text-xs font-semibold px-2 py-1 rounded-full bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300">
                    {Math.round(identification.confidence)}% sure
                  </span>
                </div>
                <p className="text-gray-700 dark:text-gray-300"><span className="font-semibold">Condition:</span> {identification.condition}</p>
                <div className="grid grid-cols-1 gap-1 text-gray-700 dark:text-gray-300">
                  <p className="flex items-center gap-2"><WaterDropIcon className="w-4 h-4 text-sky-500" /> Water every {identification.wateringFrequency} days</p>
                  <p className="flex items-center gap-2"><SunIcon className="w-4 h-4 text-amber-500" /> {identification.sunlight}</p>
                  <p className="flex items-center gap-2"><ThermometerIcon className="w-4 h-4 text-rose-500" /> {identification.temperature}</p>
                </div>
                {identification.placement && <p className="text-gray-700 dark:text-gray-300"><span className="font-semibold">Best spot:</span> {identification.placement}</p>}
                {identification.companionPlants && identification.companionPlants.length > 0 && (
                  <p className="text-gray-700 dark:text-gray-300"><span className="font-semibold">Good neighbours:</span> {identification.companionPlants.join(', ')}</p>
                )}
              </div>
            )}

            {/* Step 3: name + last watered */}
            <div>
              <label htmlFor="plant-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                2. Plant name
              </label>
              <input
                id="plant-name"
                type="text"
                value={plantName}
                onChange={(e) => setPlantName(e.target.value)}
                placeholder="For example, Money Plant"
                className="w-full mt-1 px-4 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                disabled={busy}
                required
              />
            </div>

            <div>
              <label htmlFor="last-watered-date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                3. When did you last water it?
              </label>
              <input
                id="last-watered-date"
                type="date"
                value={lastWateredDate}
                max={new Date().toISOString().split('T')[0]}
                onChange={(e) => setLastWateredDate(e.target.value)}
                className="w-full mt-1 px-4 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                disabled={busy}
                required
              />
            </div>

            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">4. Where does it live?</p>
              <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">Peave uses this for heat and rain advice.</p>
              <SpotPicker value={spot} onChange={setSpot} disabled={busy} />
            </div>

            {error && (
              <p className="text-red-500 text-sm mt-2">
                {error}
                {onSeePlans && /upgrade/i.test(error) && (
                  <button type="button" onClick={onSeePlans} className="ml-2 font-semibold underline">See plans</button>
                )}
              </p>
            )}
          </div>

          <div className="px-4 sm:px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-b-[28px] bg-gray-50 dark:bg-slate-800 border-t border-gray-200 dark:border-slate-700 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-12 px-6 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600"
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-12 px-6 flex-1 sm:flex-none font-bold bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center justify-center min-w-[120px]"
              disabled={!plantName.trim() || !imageFile || !lastWateredDate || busy}
            >
              {isLoading ? <LoaderIcon className="w-5 h-5 animate-spin" /> : 'Add plant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
