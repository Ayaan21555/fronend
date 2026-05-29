import React, { useState, useEffect } from 'react';
import { 
  MapPin, Settings, Sun, CloudRain, Wind, Thermometer, 
  TrendingUp, Plus, Edit3, Trash2, Check, X, AlertTriangle, 
  Sparkles, BarChart2, Calendar, FileText, Upload, Image as ImageIcon,
  CheckCircle2, AlertCircle, Bot, RefreshCw, TrendingDown
} from 'lucide-react';
import { Crop, Order, AppSettings } from '../types';
import { SupportedLang } from '../translations';

// ─── Market Price Engine (prices in ₹ per kg) ────────────────────────────────
// Prices based on Karnataka/Mysore APMC mandi data, May 2026
const COMMODITY_BASE_PRICES: Record<string, { base: number; unit: string; volatility: number; seasonal?: Record<number,number> }> = {
  //                          Karnataka APMC avg rates May 2026
  'Sona Masuri Wheat':   { base: 30.37, unit: '/kg', volatility: 0.018, seasonal: {2:28.50, 3:26.00, 4:25.00, 10:31.00, 11:32.00} },
  'Basmati Paddy':       { base: 36.50, unit: '/kg', volatility: 0.022, seasonal: {9:40.00, 10:38.50, 11:37.00, 0:35.00} },
  'Fresh Red Carrots':   { base: 38.00, unit: '/kg', volatility: 0.055, seasonal: {11:30.00, 0:28.00, 1:32.00, 5:45.00, 6:50.00} },
  'Sweet Golden Corn':   { base: 20.39, unit: '/kg', volatility: 0.020, seasonal: {2:19.00, 3:18.00, 8:22.00, 9:23.00} },
  'Onions':              { base: 70.00, unit: '/kg', volatility: 0.075, seasonal: {2:40.00, 3:35.00, 4:30.00, 9:85.00, 10:90.00, 11:80.00} },
  'Tomatoes':            { base: 32.00, unit: '/kg', volatility: 0.090, seasonal: {5:55.00, 6:65.00, 7:50.00, 11:25.00, 0:20.00} },
  'Potatoes':            { base: 24.00, unit: '/kg', volatility: 0.030, seasonal: {1:20.00, 2:18.00, 3:17.00, 9:26.00, 10:28.00} },
  'Sugarcane':           { base:  3.30, unit: '/kg', volatility: 0.010, seasonal: {10:3.50, 11:3.50, 0:3.40} },
};

function generateLivePrice(name: string, tickSeed: number): { price: number; change: number; pct: string; up: boolean } {
  const cfg = COMMODITY_BASE_PRICES[name];
  if (!cfg) return { price: 0, change: 0, pct: '0.0%', up: true };
  const month = new Date().getMonth();
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(),0,0).getTime()) / 86400000);
  // daily drift: deterministic, within ±volatility
  const dailySeed = Math.sin(dayOfYear * 7 + name.length * 13) * 0.5 + 0.5;
  const dailyDrift = (dailySeed - 0.5) * 2 * cfg.volatility;
  // tick micro-move: small per-refresh jitter
  const tickJitter = (Math.sin(tickSeed * 3.7 + name.charCodeAt(0)) * 0.5 + 0.5 - 0.5) * 0.006;
  const totalMove = dailyDrift + tickJitter;
  // seasonal adjustment
  const seasonalMult = cfg.seasonal?.[month] ? (cfg.seasonal[month] / cfg.base) : 1;
  const price = parseFloat((cfg.base * seasonalMult * (1 + totalMove)).toFixed(2));
  const prev  = parseFloat((cfg.base * seasonalMult * (1 + dailyDrift)).toFixed(2));
  const change = parseFloat((price - prev).toFixed(2));
  const pct = (Math.abs(totalMove) * 100).toFixed(1) + '%';
  return { price, change, up: change >= 0, pct: (change >= 0 ? '+' : '-') + pct };
}

interface FarmerDashboardProps {
  crops: Crop[];
  setCrops: React.Dispatch<React.SetStateAction<Crop[]>>;
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  settings: AppSettings;
  onOpenSettings: () => void;
  onOpenChat: (autoVoice: boolean) => void;
  lang: SupportedLang;
  t: (key: string) => string;
  showForecastModal: boolean;
  setShowForecastModal: (open: boolean) => void;
  showPricesModal: boolean;
  setShowPricesModal: (open: boolean) => void;
}

const translateQuantity = (qtyStr: string, t: (k: string) => string) => {
  if (!qtyStr) return '';
  return qtyStr.replace(/(Tons|kg|Kgs|Kg|Quintals|Boxes|Bags)/gi, (match) => {
    let key = match;
    const lower = match.toLowerCase();
    if (lower === 'kg' || lower === 'kgs') key = 'Kg';
    else if (lower === 'tons') key = 'Tons';
    else if (lower === 'quintals') key = 'Quintals';
    else if (lower === 'boxes') key = 'Boxes';
    else if (lower === 'bags') key = 'Bags';
    return ' ' + t(key);
  });
};

export default function FarmerDashboard({
  crops,
  setCrops,
  orders,
  setOrders,
  settings,
  onOpenSettings,
  onOpenChat,
  lang,
  t,
  showForecastModal,
  setShowForecastModal,
  showPricesModal,
  setShowPricesModal
}: FarmerDashboardProps) {
  // Local state for forms only
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCrop, setEditingCrop] = useState<Crop | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState(settings.farmerName || 'Ramesh Patel');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAvatarPreview, setProfileAvatarPreview] = useState(settings.farmerAvatar || '');

  // Update local state when settings change
  useEffect(() => {
    setProfileName(settings.farmerName || 'Ramesh Patel');
    setProfileAvatarPreview(settings.farmerAvatar || '');
  }, [settings.farmerName, settings.farmerAvatar]);

  // ─── Live Market Prices ──────────────────────────────────────────────────────
  const [tickSeed, setTickSeed] = useState(0);
  const [countdown, setCountdown] = useState(30);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [flashingRow, setFlashingRow] = useState<string | null>(null);

  const commodityNames = Object.keys(COMMODITY_BASE_PRICES);

  // Tick every 30 seconds: refresh all prices with a new seed
  useEffect(() => {
    const cdInterval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          setTickSeed(s => s + 1);
          setLastUpdated(new Date());
          // flash all rows briefly
          commodityNames.forEach((name, i) => {
            setTimeout(() => setFlashingRow(name), i * 80);
            setTimeout(() => setFlashingRow(null), i * 80 + 500);
          });
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(cdInterval);
  }, []);
  
  // Crop Form State
  const [cropName, setCropName] = useState('');
  const [cropQty, setCropQty] = useState('');
  const [cropUnit, setCropUnit] = useState('Kg');
  const [cropPrice, setCropPrice] = useState('');
  const [cropPriceUnit, setCropPriceUnit] = useState('/Kg');
  const [cropImage, setCropImage] = useState('');
  
  // Weather state
  const [weather, setWeather] = useState({
    temp: 23,
    condition: 'Clear Sky',
    humidity: 75,
    rainProb: 10,
    windSpeed: 9,
    advisory: 'Pleasant temperature. Ideal time for general weeding and maintaining compost piles.'
  });

  // Fetch or simulate weather based on location
  useEffect(() => {
    async function fetchWeather() {
      if (settings.weatherApiKey) {
        try {
          // Prefer coordinate-based lookup if available for maximum accuracy
          const weatherUrl = (settings.farmerLat && settings.farmerLon)
            ? `https://api.openweathermap.org/data/2.5/weather?lat=${settings.farmerLat}&lon=${settings.farmerLon}&appid=${settings.weatherApiKey}&units=metric`
            : `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(settings.farmerLocation)}&appid=${settings.weatherApiKey}&units=metric`;

          const res = await fetch(weatherUrl);
          if (res.ok) {
            const data = await res.json();
            const temp = Math.round(data.main.temp);
            const humidity = data.main.humidity;
            const windSpeed = Math.round(data.wind.speed * 3.6); // m/s to km/h
            const mainCond = data.weather[0].main;
            
            let condition = 'Clear';
            let rainProb = 0;
            if (mainCond.includes('Rain') || mainCond.includes('Drizzle') || mainCond.includes('Thunder')) {
              condition = 'Rainy';
              rainProb = 90;
            } else if (mainCond.includes('Cloud')) {
              condition = 'Cloudy';
              rainProb = 25;
            } else if (mainCond.includes('Clear')) {
              condition = 'Sunny';
              rainProb = 5;
            } else if (mainCond.includes('Mist') || mainCond.includes('Fog') || mainCond.includes('Haze')) {
              condition = 'Misty';
              rainProb = 20;
            } else {
              condition = mainCond;
              rainProb = 15;
            }

            let advisory = 'Weather conditions are stable. Ideal time for general weeding and maintaining compost piles.';
            if (rainProb > 50) {
              advisory = 'High probability of precipitation detected. Delay spraying fertilizers and check field drainage to avoid flooding.';
            } else if (temp > 33) {
              advisory = 'Heat warning: Soil moisture levels will drop quickly. Recommended to schedule irrigation in the early morning or evening.';
            } else if (windSpeed > 20) {
              advisory = 'High wind speeds predicted. Avoid spraying liquid nutrients and secure young saplings or vines.';
            } else if (mainCond.includes('Mist') || mainCond.includes('Fog')) {
              advisory = 'Low visibility due to mist/fog. Avoid pesticide spraying. Good conditions for cool-season vegetables.';
            }

            setWeather({ temp, condition, humidity, rainProb, windSpeed, advisory });
            return;
          }
        } catch (err) {
          console.error('Weather API fetch failed, using simulation', err);
        }
      }

      simulateWeather(settings.farmerLocation);
    }

    fetchWeather();
  }, [settings.farmerLocation, settings.farmerLat, settings.farmerLon, settings.weatherApiKey]);

  const simulateWeather = (location: string) => {
    const locLower = location.toLowerCase();
    const isMysore = locLower.includes('mysore') || locLower.includes('mysuru');
    const isBengaluru = locLower.includes('bengaluru') || locLower.includes('bangalore');
    const isMandya = locLower.includes('mandya');
    
    const hour = new Date().getHours();
    const isNight = hour < 6 || hour > 19;
    
    let temp = 30;
    let humidity = 64;
    let rainProb = 12;
    let windSpeed = 12;
    let condition = 'Partly Cloudy';
    let advisory = 'Weather conditions are stable. Ideal time for general weeding and maintaining compost piles.';

    if (isMysore) {
      temp = isNight ? 23 : 32;
      humidity = isNight ? 75 : 55;
      rainProb = 10;
      windSpeed = 9;
      condition = isNight ? 'Clear Night' : 'Sunny & Clear';
      advisory = isNight 
        ? 'Cool night breeze detected. Recommended to ensure greenhouse covers are secured if growing tender greens.'
        : 'Pleasant daytime temperatures (32°C). Excellent for field soil aeration and sowing carrots or wheat.';
    } else if (isBengaluru) {
      temp = isNight ? 21 : 29;
      humidity = isNight ? 80 : 60;
      rainProb = 25;
      windSpeed = 16;
      condition = 'Cloudy';
      advisory = 'Overcast skies observed. Soil moisture evaporation is low. Schedule standard light watering.';
    } else if (isMandya) {
      temp = isNight ? 24 : 33;
      humidity = isNight ? 72 : 52;
      rainProb = 15;
      windSpeed = 11;
      condition = 'Partly Cloudy';
      advisory = 'Sunny intervals expected. Standard irrigation cycles recommended for paddy and sweet corn fields.';
    } else {
      const hash = location.length * 7;
      temp = (isNight ? 20 : 28) + (hash % 6);
      humidity = 50 + (hash % 30);
      windSpeed = 8 + (hash % 15);
      rainProb = hash % 2 === 0 ? 12 : 65;
      condition = rainProb > 50 ? 'Heavy Rain Showers' : 'Partly Cloudy';
      advisory = rainProb > 50 
        ? 'Precipitation expected in your region. Hold off fertilizer applications to avoid runoff.'
        : 'Favorable conditions. Keep up general farm weeding and maintenance.';
    }

    setWeather({ temp, condition, humidity, rainProb, windSpeed, advisory });
  };

  // Image Upload handler (Base64)
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCropImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Order Accept / Reject
  const handleOrderStatus = (id: string, status: 'In Transit' | 'Rejected') => {
    setOrders(prev => prev.map(order => {
      if (order.id === id) {
        return {
          ...order,
          status,
          eta: status === 'In Transit' ? '35 mins' : null
        };
      }
      return order;
    }));
  };

  // Save New or Edited Crop Listing
  const handleSaveCrop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cropName || !cropQty || !cropPrice) return;

    const parsedQty = parseFloat(cropQty);
    const parsedPrice = parseFloat(cropPrice);

    if (editingCrop) {
      setCrops(prev => prev.map(c => c.id === editingCrop.id ? {
        ...c,
        name: cropName,
        quantity: parsedQty,
        unit: cropQty.includes('Ton') ? 'Tons' : cropUnit,
        price: parsedPrice,
        priceUnit: cropPriceUnit,
        image: cropImage || c.image
      } : c));
      setEditingCrop(null);
    } else {
      const newCrop: Crop = {
        id: Date.now(),
        name: cropName,
        quantity: parsedQty,
        unit: cropUnit,
        price: parsedPrice,
        priceUnit: cropPriceUnit,
        image: cropImage || 'https://images.unsplash.com/photo-1592919016327-519e27233ff0?auto=format&fit=crop&q=80&w=200'
      };
      setCrops(prev => [...prev, newCrop]);
    }

    setCropName('');
    setCropQty('');
    setCropUnit('Kg');
    setCropPrice('');
    setCropPriceUnit('/Kg');
    setCropImage('');
    setShowAddModal(false);
  };

  const handleEditClick = (crop: Crop) => {
    setEditingCrop(crop);
    setCropName(crop.name);
    setCropQty(crop.quantity.toString());
    setCropUnit(crop.unit);
    setCropPrice(crop.price.toString());
    setCropPriceUnit(crop.priceUnit);
    setCropImage(crop.image);
    setShowAddModal(true);
  };

  const handleDeleteClick = (id: number) => {
    if (confirm(t('confirm_delete'))) {
      setCrops(prev => prev.filter(c => c.id !== id));
    }
  };

  const farmerOrders = orders.filter(o => o.farmer.toLowerCase().includes('ramesh') || o.farmer === 'Mandya Farmer');

  return (
    <div className="min-h-screen bg-[#FFFBF0] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#FFFBF0]/85 backdrop-blur-md border-b border-amber-100/50 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <div 
            onClick={onOpenSettings}
            className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 px-3 py-2 rounded-2xl shadow-sm hover:bg-emerald-100 transition-all cursor-pointer group"
          >
            <MapPin className="text-emerald-600 w-5 h-5 group-hover:scale-110 transition-transform" />
            <span className="text-sm font-bold text-emerald-800">{settings.farmerLocation}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-white text-xl shadow-lg shadow-emerald-500/20 animate-bounce">
            🌿
          </div>
          <span className="text-2xl font-bold tracking-tight text-[#1A2E23] mr-8">{t('app_title')}</span>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={onOpenSettings}
            className="w-11 h-11 rounded-2xl bg-white border border-amber-100 flex items-center justify-center text-stone-700 hover:bg-amber-50 hover:border-emerald-200 transition-all shadow-sm"
            title="Open Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
          {/* Avatar — click to edit profile */}
          <button
            onClick={() => setShowProfileModal(true)}
            className="relative w-11 h-11 rounded-2xl overflow-hidden shadow-inner border-2 border-white hover:scale-105 transition-transform group"
            title="Edit Profile"
          >
            {settings.farmerAvatar ? (
              <img src={settings.farmerAvatar} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white font-black text-sm">
                {(settings.farmerName || 'R').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Edit3 className="w-4 h-4 text-white" />
            </div>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full p-6 space-y-8">
        
        {/* Weather advisory section */}
        <section className="space-y-4">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1A2E23] to-[#0A1A10] rounded-[2.5rem] p-8 text-white shadow-2xl">
            <div className="relative z-10 flex flex-col md:flex-row justify-between gap-8">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  {weather.rainProb > 40 ? (
                    <CloudRain className="w-16 h-16 text-emerald-400 animate-pulse" />
                  ) : (
                    <Sun className="w-16 h-16 text-amber-400 animate-spin-slow" />
                  )}
                  <div>
                    <h2 className="text-4xl font-bold tracking-tight">{weather.temp}°C</h2>
                    <p className="text-emerald-400 font-bold uppercase tracking-widest text-xs">
                      {t(weather.condition)} • {t(settings.farmerLocation)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-8">
                  <div>
                    <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">{t('humidity')}</p>
                    <p className="text-lg font-bold flex items-center gap-1">
                      <Thermometer className="w-4 h-4 text-emerald-500" />
                      {weather.humidity}%
                    </p>
                  </div>
                  <div>
                    <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">{t('rain_prob')}</p>
                    <p className="text-lg font-bold flex items-center gap-1">
                      <CloudRain className="w-4 h-4 text-sky-400" />
                      {weather.rainProb}%
                    </p>
                  </div>
                  <div>
                    <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">{t('wind_speed')}</p>
                    <p className="text-lg font-bold flex items-center gap-1">
                      <Wind className="w-4 h-4 text-teal-400" />
                      {weather.windSpeed} km/h
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-end">
                <button 
                  onClick={() => setShowForecastModal(true)}
                  className="bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 px-6 py-3 rounded-2xl font-bold text-sm transition-all flex items-center gap-2"
                >
                  {t('view_forecast')} →
                </button>
              </div>
            </div>
            <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-emerald-500/10 rounded-full blur-[100px]"></div>
          </div>

          {/* AI Smart Advisory Banner */}
          <div className="bg-amber-50/80 backdrop-blur border-l-4 border-amber-400 p-5 rounded-3xl flex items-start gap-4 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 bg-amber-400/20 rounded-xl flex items-center justify-center shrink-0">
              <Sparkles className="text-amber-600 w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-black text-amber-700 uppercase tracking-widest mb-1">{t('weather_advisory')}</p>
              <p className="text-stone-800 font-semibold leading-snug">{weather.advisory}</p>
              
              {/* Dynamic sowing recommendation */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full uppercase tracking-wider">
                  {t('recommended_sow')}:
                </span>
                <span className="text-xs font-bold text-[#1A2E23] underline decoration-emerald-500 decoration-2">
                  {weather.rainProb > 40 ? `${t('Basmati Paddy')}, ${t('Sweet Golden Corn')}` : `${t('Fresh Red Carrots')}, ${t('Premium Sona Masuri Wheat')}`}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Core Tool Buttons Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <button 
            onClick={() => setShowPricesModal(true)}
            className="bg-gradient-to-br from-[#EABB00] to-[#D97706] p-8 rounded-[2.5rem] text-white flex items-center gap-6 shadow-xl shadow-amber-500/20 hover:scale-[1.02] transition-all group relative overflow-hidden text-left"
          >
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center text-3xl shrink-0 group-hover:rotate-12 transition-transform">
              <TrendingUp className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-2xl font-bold mb-1 flex items-center gap-2">
                {t('market_prices')}
                <span className="text-xs bg-white/20 px-2 py-0.5 rounded font-black tracking-widest">{t('live')}</span>
              </h3>
              <p className="text-amber-100 text-sm opacity-90">{t('market_prices_desc')}</p>
            </div>
            <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/5 rounded-full"></div>
          </button>

          {/* Respectful Audio Support Card (triggers chatbot drawer voice assistant) */}
          <button 
            onClick={() => onOpenChat(true)}
            className="bg-gradient-to-br from-emerald-600 to-teal-800 p-8 rounded-[2.5rem] text-white flex items-center gap-6 shadow-xl shadow-emerald-500/20 hover:scale-[1.02] transition-all group relative overflow-hidden text-left"
          >
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center text-3xl shrink-0">
              🎙️
            </div>
            <div>
              <h3 className="text-2xl font-bold mb-1">{t('voice_support')}</h3>
              <p className="text-emerald-100 text-sm opacity-90">{t('voice_support_desc')}</p>
            </div>
            <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/5 rounded-full"></div>
          </button>
        </section>

        {/* Incoming Orders Section (Accept/Reject delivery location visible) */}
        {farmerOrders.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <h2 className="text-3xl font-bold text-stone-800 tracking-tight">{t('incoming_orders')}</h2>
              <span className="bg-orange-500 text-white font-black text-xs px-2.5 py-1 rounded-full animate-pulse">
                {farmerOrders.filter(o => o.status === 'Awaiting Approval').length} PENDING
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {farmerOrders.map((order) => (
                <div 
                  key={order.id} 
                  className={`bg-white rounded-[2rem] p-6 border shadow-sm transition-all flex flex-col md:flex-row md:items-center justify-between gap-6 ${
                    order.status === 'Awaiting Approval' 
                      ? 'border-orange-200 bg-orange-50/10' 
                      : order.status === 'In Transit' 
                      ? 'border-emerald-200 bg-emerald-50/5' 
                      : 'border-stone-100'
                  }`}
                >
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-xs font-bold bg-stone-100 text-stone-600 px-2 py-0.5 rounded">
                        Order #{order.id}
                      </span>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider ${
                        order.status === 'Awaiting Approval' 
                          ? 'bg-amber-100 text-amber-700' 
                          : order.status === 'In Transit' 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {order.status === 'Awaiting Approval' ? t('pending') : order.status === 'In Transit' ? t('order_dispatched') : t('order_rejected')}
                      </span>
                      <span className="text-xs text-stone-400 font-medium">{t('placed_on')}: {order.orderDate}</span>
                    </div>

                    <h3 className="text-xl font-bold text-stone-850">
                      {t('requesting')} <span className="text-emerald-700">{t(order.crop)}</span> ({translateQuantity(order.quantity, t)})
                    </h3>

                    {/* Buyer Delivery Location */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 text-sm font-medium text-stone-600">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-orange-500 shrink-0" />
                        <span>{t('deliver_to')}: <strong className="text-stone-850">{t(order.buyerLocation)}</strong></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-stone-400">•</span>
                        <span className="bg-orange-50 text-orange-700 px-2 py-0.5 rounded text-xs font-bold">
                          {order.distance} {t('km away')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-2xl font-black text-stone-800">₹{order.price.toLocaleString('en-IN')}</p>
                    <p className="text-xs text-stone-400 font-bold uppercase tracking-wider">{t('total_value')}</p>
                  </div>

                  <div className="flex md:flex-col lg:flex-row gap-2 shrink-0">
                    {order.status === 'Awaiting Approval' ? (
                      <>
                        <button 
                          onClick={() => handleOrderStatus(order.id, 'In Transit')}
                          className="flex-1 md:w-full lg:flex-1 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-2xl font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/10 transition-colors"
                        >
                          <Check className="w-4 h-4" />
                          {t('accept_delivery')}
                        </button>
                        <button 
                          onClick={() => handleOrderStatus(order.id, 'Rejected')}
                          className="bg-red-50 hover:bg-red-100 text-red-600 px-5 py-3 rounded-2xl font-bold flex items-center justify-center gap-1.5 transition-colors border border-red-100"
                        >
                          <X className="w-4 h-4" />
                          {t('reject')}
                        </button>
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 text-stone-500 font-bold text-sm bg-stone-50 border border-stone-100 px-4 py-2.5 rounded-2xl">
                        {order.status === 'In Transit' ? (
                          <>
                            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600" />
                            <span className="text-emerald-700">{t('order_dispatched')}</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-4.5 h-4.5 text-red-500" />
                            <span className="text-red-700">{t('order_rejected')}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* My Active Crops Section */}
        <section className="space-y-6 pb-24">
          <div className="flex justify-between items-center">
            <h2 className="text-3xl font-bold text-stone-850 tracking-tight">{t('active_crops')}</h2>
            <button 
              onClick={() => {
                setEditingCrop(null);
                setCropName('');
                setCropQty('');
                setCropUnit('Kg');
                setCropPrice('');
                setCropPriceUnit('/Kg');
                setCropImage('');
                setShowAddModal(true);
              }}
              className="bg-[#1A2E23] hover:bg-emerald-950 text-white px-6 py-3.5 rounded-2xl font-bold flex items-center gap-2 transition-all shadow-lg hover:scale-[1.01]"
            >
              <Plus className="w-5 h-5" />
              {t('add_new_listing')}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {crops.map((crop) => (
              <div key={crop.id} className="bg-white rounded-[2rem] p-5 flex flex-col sm:flex-row items-center gap-6 shadow-sm border border-stone-100 hover:shadow-md hover:border-emerald-100 transition-all duration-300">
                <img 
                  src={crop.image} 
                  alt={crop.name}
                  className="w-full sm:w-28 h-28 object-cover rounded-3xl shadow-inner border border-stone-100"
                />
                <div className="flex-1 text-center sm:text-left">
                  <h3 className="text-xl font-bold text-stone-800">{t(crop.name)}</h3>
                  <div className="flex flex-wrap justify-center sm:justify-start gap-4 mt-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-stone-400">{t('in_stock')}:</span>
                      <span className="font-bold text-emerald-600">{crop.quantity} {t(crop.unit)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-stone-400">{t('price')}:</span>
                      <span className="font-bold text-stone-850">₹{crop.price}{t(crop.priceUnit)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 sm:flex-col lg:flex-row">
                  <button 
                    onClick={() => handleEditClick(crop)}
                    className="p-3.5 rounded-xl bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors border border-amber-100/50"
                    title="Edit Crop Listing"
                  >
                    <Edit3 className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => handleDeleteClick(crop.id)}
                    className="p-3.5 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors border border-red-100/50"
                    title="Delete Crop Listing"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Add / Edit Crop Listing Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-xl bg-white border border-stone-100 rounded-[2.5rem] p-8 shadow-2xl relative">
            <button 
              onClick={() => setShowAddModal(false)}
              className="absolute top-6 right-6 w-10 h-10 rounded-xl hover:bg-stone-50 flex items-center justify-center text-stone-400"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-2xl font-bold text-stone-850 mb-6 flex items-center gap-2">
              <Sparkles className="text-emerald-500 w-5 h-5" />
              {editingCrop ? t('apply_changes') : t('add_new_listing')}
            </h3>

            <form onSubmit={handleSaveCrop} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-600">{t('crop_name')}</label>
                <input 
                  type="text"
                  placeholder={t('crop_name_placeholder')}
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-100 hover:border-emerald-200 focus:border-emerald-500 focus:bg-white rounded-2xl px-4 py-3 text-sm outline-none transition-all font-medium text-stone-700"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-600">{t('in_stock_qty')}</label>
                  <div className="flex gap-2">
                    <input 
                      type="number"
                      placeholder={t('qty_placeholder')}
                      value={cropQty}
                      onChange={(e) => setCropQty(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-100 focus:border-emerald-500 focus:bg-white rounded-2xl px-4 py-3 text-sm outline-none transition-all font-medium text-stone-700"
                      required
                    />
                    <select 
                      value={cropUnit}
                      onChange={(e) => setCropUnit(e.target.value)}
                      className="bg-stone-50 border border-stone-100 rounded-2xl px-3 outline-none text-sm font-bold text-stone-600"
                    >
                      <option value="Kg">{t('Kg')}</option>
                      <option value="Tons">{t('Tons')}</option>
                      <option value="Quintals">{t('Quintals')}</option>
                      <option value="Boxes">{t('Boxes')}</option>
                      <option value="Bags">{t('Bags')}</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-600">{t('unit_price')} (₹)</label>
                  <div className="flex gap-2">
                    <input 
                      type="number"
                      placeholder="e.g. 2450"
                      value={cropPrice}
                      onChange={(e) => setCropPrice(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-100 focus:border-emerald-500 focus:bg-white rounded-2xl px-4 py-3 text-sm outline-none transition-all font-medium text-stone-700"
                      required
                    />
                    <select 
                      value={cropPriceUnit}
                      onChange={(e) => setCropPriceUnit(e.target.value)}
                      className="bg-stone-50 border border-stone-100 rounded-2xl px-3 outline-none text-sm font-bold text-stone-600"
                    >
                      <option value="/Kg">{t('/Kg')}</option>
                      <option value="/q">{t('/q')}</option>
                      <option value="/box">{t('/box')}</option>
                      <option value="/bag">{t('/bag')}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Crop Image Upload Input */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-stone-600 block">{t('crop_image_label')}</label>
                <div className="flex gap-4 items-center">
                  <div className="w-24 h-24 rounded-2xl bg-stone-50 border border-dashed border-stone-250 flex items-center justify-center overflow-hidden shrink-0 relative">
                    {cropImage ? (
                      <img src={cropImage} alt="Crop Preview" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-stone-300" />
                    )}
                  </div>
                  <label className="flex-1 flex flex-col items-center justify-center bg-stone-50 hover:bg-stone-100 border border-dashed border-stone-200 rounded-2xl p-4 cursor-pointer transition-colors text-center group">
                    <Upload className="w-5 h-5 text-stone-400 group-hover:text-emerald-600 transition-colors mb-1" />
                    <span className="text-xs font-bold text-stone-600">{t('upload_photo')}</span>
                    <span className="text-[10px] text-stone-400">{t('click_to_select_image')}</span>
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 bg-stone-100 hover:bg-stone-200 text-stone-750 py-3.5 rounded-2xl font-bold transition-all"
                >
                  {t('cancel')}
                </button>
                <button 
                  type="submit" 
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-3.5 rounded-2xl font-bold shadow-lg shadow-emerald-500/20 transition-all"
                >
                  {editingCrop ? t('apply_changes') : t('publish_listing')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7-Day Forecast Modal */}
      {showForecastModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-2xl bg-white border border-stone-100 rounded-[2.5rem] p-8 shadow-2xl relative">
            <button 
              onClick={() => setShowForecastModal(false)}
              className="absolute top-6 right-6 w-10 h-10 rounded-xl hover:bg-stone-50 flex items-center justify-center text-stone-400"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-2xl font-bold text-stone-850 mb-1 flex items-center gap-2">
              <Calendar className="text-emerald-500 w-6 h-6 animate-pulse" />
              {t('sowing_forecast')}
            </h3>
            <p className="text-xs font-bold text-stone-400 mb-6 uppercase tracking-wider">{settings.farmerLocation.split(',')[0]} {t('region_advisory')}</p>

            <div className="space-y-4">
              {[
                { day: 'Saturday (Today)', temp: '32°C', pop: '12%', status: 'Partly Cloudy', advice: 'Ideal conditions for sowing wheat and dry carrots. Good weather.' },
                { day: 'Sunday (Tomorrow)', temp: '29°C', pop: '85%', status: 'Heavy Rain Showers', advice: 'Alert: Avoid fertilizer spray. Delay sowing. Waterlogging risk.' },
                { day: 'Monday', temp: '27°C', pop: '60%', status: 'Moderate Showers', advice: 'Drain field lanes. Great time for transplanting paddy saplings.' },
                { day: 'Tuesday', temp: '30°C', pop: '20%', status: 'Scattered clouds', advice: 'Sow pulses and corn. Temperature is cool and soil is moist.' },
                { day: 'Wednesday', temp: '31°C', pop: '10%', status: 'Sunny Day', advice: 'Apply standard pesticides. Start wheat soil preparation.' },
                { day: 'Thursday', temp: '33°C', pop: '5%', status: 'Clear & Hot', advice: 'Irrigate crops in early morning. Soil dryness is high.' },
                { day: 'Friday', temp: '32°C', pop: '15%', status: 'Warm & Breeze', advice: 'Harvest leafy vegetables. Excellent sunlight profile.' }
              ].map((dayItem, idx) => (
                <div key={idx} className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-stone-100 pb-3 gap-2">
                  <div className="w-36 font-bold text-stone-700 text-sm">{t(dayItem.day)}</div>
                  <div className="flex items-center gap-4 text-xs font-bold">
                    <span className="text-emerald-600 bg-emerald-50 px-2 py-1 rounded">{dayItem.temp}</span>
                    <span className="text-sky-600 bg-sky-50 px-2 py-1 rounded">{t('rain_prob')}: {dayItem.pop}</span>
                  </div>
                  <div className="flex-1 text-xs text-stone-500 font-semibold italic pl-0 sm:pl-4">{t(dayItem.advice)}</div>
                </div>
              ))}
            </div>
            
            <button 
              onClick={() => setShowForecastModal(false)}
              className="w-full bg-[#1A2E23] hover:bg-emerald-950 text-white font-bold py-3.5 rounded-2xl mt-6 transition-all"
            >
              {t('close_forecast')}
            </button>
          </div>
        </div>
      )}

      {/* Market Prices Trend Modal */}
      {showPricesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-2xl bg-white border border-stone-100 rounded-[2.5rem] shadow-2xl relative flex flex-col max-h-[90vh]">
            {/* Fixed Header */}
            <div className="p-8 pb-4 border-b border-stone-100 flex-shrink-0 relative">
              <button 
                onClick={() => setShowPricesModal(false)}
                className="absolute top-6 right-6 w-10 h-10 rounded-xl hover:bg-stone-50 flex items-center justify-center text-stone-400"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-2xl font-bold text-[#1A2E23] mb-1 flex items-center gap-3">
                <BarChart2 className="text-amber-500 w-6 h-6" />
                {t('mandi_trends')}
                <span className="text-[10px] bg-red-500 text-white px-2.5 py-1 rounded-full font-black tracking-widest uppercase animate-pulse">
                  LIVE
                </span>
              </h3>
              <p className="text-xs font-bold text-stone-400 uppercase tracking-wider">{t('commodity_index')} &bull; {t('prices_per_kg') || 'Prices per Kilogram'}</p>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1 p-8 pt-5 space-y-3">
              {commodityNames.map((name) => {
                const { price, change, pct, up } = generateLivePrice(name, tickSeed);
                const isFlashing = flashingRow === name;
                const cfg = COMMODITY_BASE_PRICES[name];
                const maxPrice = cfg.base * 1.5;
                return (
                  <div
                    key={name}
                    className={`rounded-2xl border p-4 transition-all duration-300 ${
                      isFlashing
                        ? up ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'
                        : 'bg-stone-50/60 border-stone-100 hover:bg-white'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-2">
                      <div>
                        <span className="text-sm font-bold text-stone-800">{t(name)}</span>
                        <span className="ml-2 text-[10px] text-stone-400 font-medium">{cfg.unit}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-black text-stone-900">₹{price.toFixed(2)}<span className="text-xs font-bold text-stone-400">/kg</span></span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 ${
                          up ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                        }`}>
                          {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {pct}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          up
                            ? 'bg-gradient-to-r from-emerald-400 to-emerald-600'
                            : 'bg-gradient-to-r from-amber-400 to-red-400'
                        }`}
                        style={{ width: `${Math.min((price / maxPrice) * 100, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

              {/* Live auto-refresh status bar */}
              <div className="mt-3 bg-stone-50 border border-stone-100 rounded-2xl p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-stone-500 font-medium">
                  <RefreshCw className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{t('last_updated') || 'Last updated'}: <strong className="text-stone-700">{lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</strong></span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                  {t('next_update') || 'Next update'}: <strong>{countdown}s</strong>
                </div>
              </div>

              <div className="mt-3 bg-amber-50 border border-amber-100 rounded-2xl p-4 text-xs font-semibold text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{t('tomato_price_alert')}</span>
              </div>


            {/* Fixed Footer */}
            <div className="p-6 pt-4 border-t border-stone-100 flex-shrink-0">
              <button 
                onClick={() => setShowPricesModal(false)}
                className="w-full bg-[#1A2E23] hover:bg-emerald-950 text-white font-bold py-3.5 rounded-2xl transition-all"
              >
                {t('close_trends')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating AI Assistant FAB (Opens chat drawer in Text Mode) */}
      <button 
        onClick={() => onOpenChat(false)}
        className="fixed bottom-8 right-8 w-16 h-16 bg-gradient-to-br from-[#10B981] to-[#059669] text-white rounded-2xl shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all z-45 group shadow-emerald-500/25"
      >
        <Bot className="w-8 h-8" />
        <span className="absolute right-20 bg-[#1A2E23] text-white px-4 py-2 rounded-xl text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-2xl pointer-events-none">
          {t('app_title')} AI
        </span>
      </button>
    </div>
  );
}
