import React, { useState, useEffect } from 'react';
import { X, Settings, Check, MapPin } from 'lucide-react';
import { AppSettings } from '../types';

interface SettingsPanelProps {
  settings: AppSettings;
  onSave: (settings: AppSettings) => void;
  isOpen: boolean;
  onClose: () => void;
  t: (key: string) => string;
}

export default function SettingsPanel({ settings, onSave, isOpen, onClose, t }: SettingsPanelProps) {
  const [localSettings, setLocalSettings] = useState<AppSettings>({ ...settings });
  const [isSaved, setIsSaved] = useState(false);

  const [farmerQuery, setFarmerQuery] = useState(settings.farmerLocation);
  const [buyerQuery, setBuyerQuery] = useState(settings.buyerLocation);
  
  const [farmerSuggestions, setFarmerSuggestions] = useState<any[]>([]);
  const [buyerSuggestions, setBuyerSuggestions] = useState<any[]>([]);
  
  const [isFarmerLoading, setIsFarmerLoading] = useState(false);
  const [isBuyerLoading, setIsBuyerLoading] = useState(false);
  
  const [farmerValid, setFarmerValid] = useState(true);
  const [buyerValid, setBuyerValid] = useState(true);

  // Sync state on open
  useEffect(() => {
    if (isOpen) {
      setLocalSettings({ ...settings });
      setFarmerQuery(settings.farmerLocation);
      setBuyerQuery(settings.buyerLocation);
      setFarmerValid(true);
      setBuyerValid(true);
      setFarmerSuggestions([]);
      setBuyerSuggestions([]);
    }
  }, [isOpen, settings]);

  // Farmer Location Suggestions Fetch (Debounced)
  useEffect(() => {
    if (!isOpen) return;

    if (farmerQuery === localSettings.farmerLocation) {
      setFarmerValid(true);
      setFarmerSuggestions([]);
      return;
    }

    setFarmerValid(false);

    if (farmerQuery.trim().length < 2) {
      setFarmerSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsFarmerLoading(true);
      try {
        const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(farmerQuery)}&limit=5&countrycode=in`);
        if (response.ok) {
          const data = await response.json();
          const items = data.features.map((f: any) => {
            const p = f.properties;
            const parts = [p.name];
            if (p.city && p.city !== p.name) parts.push(p.city);
            if (p.state) parts.push(p.state);
            return {
              display: parts.join(', '),
              lat: f.geometry.coordinates[1],
              lon: f.geometry.coordinates[0]
            };
          });
          setFarmerSuggestions(items);
        }
      } catch (err) {
        console.error('Error fetching farmer suggestions:', err);
      } finally {
        setIsFarmerLoading(false);
      }
    }, 450);

    return () => clearTimeout(delayDebounceFn);
  }, [farmerQuery, localSettings.farmerLocation, isOpen]);

  // Buyer Location Suggestions Fetch (Debounced)
  useEffect(() => {
    if (!isOpen) return;

    if (buyerQuery === localSettings.buyerLocation) {
      setBuyerValid(true);
      setBuyerSuggestions([]);
      return;
    }

    setBuyerValid(false);

    if (buyerQuery.trim().length < 2) {
      setBuyerSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsBuyerLoading(true);
      try {
        const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(buyerQuery)}&limit=5&countrycode=in`);
        if (response.ok) {
          const data = await response.json();
          const items = data.features.map((f: any) => {
            const p = f.properties;
            const parts = [p.name];
            if (p.city && p.city !== p.name) parts.push(p.city);
            if (p.state) parts.push(p.state);
            return {
              display: parts.join(', '),
              lat: f.geometry.coordinates[1],
              lon: f.geometry.coordinates[0]
            };
          });
          setBuyerSuggestions(items);
        }
      } catch (err) {
        console.error('Error fetching buyer suggestions:', err);
      } finally {
        setIsBuyerLoading(false);
      }
    }, 450);

    return () => clearTimeout(delayDebounceFn);
  }, [buyerQuery, localSettings.buyerLocation, isOpen]);

  const handleSelectFarmer = (item: any) => {
    setLocalSettings(prev => ({
      ...prev,
      farmerLocation: item.display,
      farmerLat: item.lat,
      farmerLon: item.lon
    }));
    setFarmerQuery(item.display);
    setFarmerSuggestions([]);
    setFarmerValid(true);
  };

  const handleSelectBuyer = (item: any) => {
    setLocalSettings(prev => ({
      ...prev,
      buyerLocation: item.display,
      buyerLat: item.lat,
      buyerLon: item.lon
    }));
    setBuyerQuery(item.display);
    setBuyerSuggestions([]);
    setBuyerValid(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmerValid || !buyerValid) return;
    
    onSave(localSettings);
    setIsSaved(true);
    setTimeout(() => {
      setIsSaved(false);
      onClose();
    }, 1200);
  };

  if (!isOpen) return null;

  const isFormValid = farmerValid && buyerValid;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-md animate-fadeIn">
      <div 
        className="w-full max-w-xl bg-white border border-stone-100 rounded-[2.5rem] p-8 shadow-2xl flex flex-col relative overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
              <Settings className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-stone-800">{t('system_settings')}</h2>
              <p className="text-xs font-medium text-stone-400">{t('system_settings_desc')}</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl hover:bg-stone-50 flex items-center justify-center text-stone-400 hover:text-stone-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Location / Demographics */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-stone-400 uppercase tracking-widest">{t('demo_demographics')}</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              
              {/* Farmer Location Field */}
              <div className="space-y-2 relative">
                <label className="text-xs font-bold text-stone-600 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  {t('farmer_location')}
                </label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={farmerQuery}
                    onChange={(e) => setFarmerQuery(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-100 hover:border-emerald-200 focus:border-emerald-500 focus:bg-white rounded-2xl px-4 py-3 text-sm outline-none transition-all font-medium text-stone-700 pr-10"
                    placeholder={t('search_location_placeholder') || 'Search location...'}
                  />
                  {isFarmerLoading && (
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
                      <span className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></span>
                    </div>
                  )}
                </div>
                
                {/* Suggestions Dropdown */}
                {farmerSuggestions.length > 0 && (
                  <div className="absolute z-[110] left-0 right-0 mt-1 bg-white border border-stone-200 rounded-2xl shadow-2xl max-h-48 overflow-y-auto divide-y divide-stone-100">
                    {farmerSuggestions.map((item, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => handleSelectFarmer(item)}
                        className="w-full text-left px-4 py-2.5 text-xs text-stone-750 hover:bg-emerald-50 hover:text-emerald-900 transition-colors font-medium flex flex-col gap-0.5"
                      >
                        <span className="font-bold">{item.display}</span>
                        <span className="text-[9px] text-stone-400 font-normal">Lat: {item.lat.toFixed(4)}, Lon: {item.lon.toFixed(4)}</span>
                      </button>
                    ))}
                  </div>
                )}
                
                {!farmerValid && !isFarmerLoading && (
                  <p className="text-[10px] text-red-500 font-bold mt-1">
                    ⚠️ {t('select_location_warning') || 'Please select a valid location from the suggestions list.'}
                  </p>
                )}
              </div>

              {/* Buyer Location Field */}
              <div className="space-y-2 relative">
                <label className="text-xs font-bold text-stone-600 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-orange-500" />
                  {t('buyer_location')}
                </label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={buyerQuery}
                    onChange={(e) => setBuyerQuery(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-100 hover:border-emerald-200 focus:border-emerald-500 focus:bg-white rounded-2xl px-4 py-3 text-sm outline-none transition-all font-medium text-stone-700 pr-10"
                    placeholder={t('search_location_placeholder') || 'Search location...'}
                  />
                  {isBuyerLoading && (
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
                      <span className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin"></span>
                    </div>
                  )}
                </div>
                
                {/* Suggestions Dropdown */}
                {buyerSuggestions.length > 0 && (
                  <div className="absolute z-[110] left-0 right-0 mt-1 bg-white border border-stone-200 rounded-2xl shadow-2xl max-h-48 overflow-y-auto divide-y divide-stone-100">
                    {buyerSuggestions.map((item, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => handleSelectBuyer(item)}
                        className="w-full text-left px-4 py-2.5 text-xs text-stone-750 hover:bg-orange-50 hover:text-orange-950 transition-colors font-medium flex flex-col gap-0.5"
                      >
                        <span className="font-bold">{item.display}</span>
                        <span className="text-[9px] text-stone-400 font-normal">Lat: {item.lat.toFixed(4)}, Lon: {item.lon.toFixed(4)}</span>
                      </button>
                    ))}
                  </div>
                )}
                
                {!buyerValid && !isBuyerLoading && (
                  <p className="text-[10px] text-red-500 font-bold mt-1">
                    ⚠️ {t('select_location_warning') || 'Please select a valid location from the suggestions list.'}
                  </p>
                )}
              </div>

            </div>
          </div>

          {/* Form Actions */}
          <div className="flex gap-3 pt-4">
            <button 
              type="button" 
              onClick={onClose}
              className="flex-1 bg-stone-100 hover:bg-stone-200 text-stone-700 py-4 rounded-2xl font-bold transition-all"
            >
              {t('cancel')}
            </button>
            <button 
              type="submit" 
              disabled={!isFormValid}
              className={`flex-1 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg ${
                !isFormValid
                  ? 'bg-stone-300 cursor-not-allowed shadow-none'
                  : isSaved 
                    ? 'bg-emerald-600 shadow-emerald-500/20' 
                    : 'bg-[#1A2E23] hover:bg-emerald-950 shadow-stone-900/10'
              }`}
            >
              {isSaved ? (
                <>
                  <Check className="w-5 h-5" />
                  {t('saved_successfully')}
                </>
              ) : (
                t('save_settings')
              )}
            </button>
          </div>
        </form>

        <div className="absolute -bottom-20 -right-20 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none"></div>
      </div>
    </div>
  );
}
