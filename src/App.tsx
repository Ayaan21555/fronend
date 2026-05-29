import React, { useState, useEffect } from 'react';
import FarmerDashboard from './components/FarmerDashboard';
import BuyerDashboard from './components/BuyerDashboard';
import SettingsPanel from './components/SettingsPanel';
import ChatbotDrawer from './components/ChatbotDrawer';
import { Crop, Order, CartItem, AppSettings } from './types';
import { TRANSLATIONS, SupportedLang } from './translations';
import { Settings, Info, Languages } from 'lucide-react';

export default function App() {
  // Lang state persisted in localStorage
  const [lang, setLang] = useState<SupportedLang>(() => {
    return (localStorage.getItem('agro_lang') as SupportedLang) || 'en';
  });

  // Translation helper
  const t = (key: string): string => {
    return TRANSLATIONS[lang]?.[key] || TRANSLATIONS['en']?.[key] || key;
  };

  // Shared state persisted in localStorage
  const [crops, setCrops] = useState<Crop[]>(() => {
    const saved = localStorage.getItem('agro_crops');
    return saved ? JSON.parse(saved) : [
      {
        id: 1,
        name: "Premium Sona Masuri Wheat",
        image: "https://images.unsplash.com/photo-1542332213-9b5a5a3fad35?auto=format&fit=crop&q=80&w=200",
        quantity: 450,
        unit: "Kg",
        price: 2450,
        priceUnit: "/q"
      },
      {
        id: 2,
        name: "Fresh Red Carrots",
        image: "https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&q=80&w=200",
        quantity: 120,
        unit: "Kg",
        price: 45,
        priceUnit: "/Kg"
      }
    ];
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('agro_orders');
    return saved ? JSON.parse(saved) : [
      {
        id: "AV-4211",
        crop: "Premium Sona Masuri Wheat",
        quantity: "1.5 Tons",
        price: 36750,
        farmer: "Ramesh Patel", // Belongs to local farmer रमेश पटेल
        buyer: "Retail Mart Inc.",
        buyerLocation: "Indiranagar, Bengaluru",
        status: "Awaiting Approval",
        eta: null,
        distance: 12,
        orderDate: new Date().toLocaleDateString()
      },
      {
        id: "AV-9042",
        crop: "Onions",
        quantity: "400kg",
        farmer: "Sanjay Rao",
        buyer: "Retail Mart Inc.",
        buyerLocation: "Koramangala, Bengaluru",
        status: "In Transit",
        eta: "45 mins",
        distance: 14,
        orderDate: new Date().toLocaleDateString()
      },
      {
        id: "AV-8911",
        crop: "Wheat",
        quantity: "2 Tons",
        farmer: "Harpreet S.",
        buyer: "Retail Mart Inc.",
        buyerLocation: "Whitefield, Bengaluru",
        status: "Awaiting Pickup",
        eta: null,
        distance: 120,
        orderDate: new Date().toLocaleDateString()
      }
    ];
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('agro_cart');
    return saved ? JSON.parse(saved) : [];
  });

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('agro_settings');
    const defaultFarmerLoc = import.meta.env.VITE_FARMER_LOCATION || 'Mysore, Karnataka';
    const defaultBuyerLoc = import.meta.env.VITE_BUYER_LOCATION || 'Indiranagar, Bengaluru';
    
    const defaultFarmerLat = 12.2958;
    const defaultFarmerLon = 76.6394;
    const defaultBuyerLat = 12.9719;
    const defaultBuyerLon = 77.6412;
    
    if (saved) {
      const parsed = JSON.parse(saved);
      // Migrate old default location to Mysore
      if (parsed.farmerLocation === 'Mandya, Karnataka') {
        parsed.farmerLocation = 'Mysore, Karnataka';
        parsed.farmerLat = defaultFarmerLat;
        parsed.farmerLon = defaultFarmerLon;
      }
      
      const isFarmerMysore = parsed.farmerLocation?.toLowerCase().includes('myso') || parsed.farmerLocation?.toLowerCase().includes('mysu');
      const isBuyerIndiranagar = parsed.buyerLocation?.toLowerCase().includes('indira');

      return {
        chatbotApiUrl: import.meta.env.VITE_CHATBOT_API_URL || '',
        chatbotAuthToken: import.meta.env.VITE_CHATBOT_AUTH_TOKEN || '',
        weatherApiKey: import.meta.env.VITE_WEATHER_API_KEY || '',
        farmerLocation: parsed.farmerLocation || defaultFarmerLoc,
        buyerLocation: parsed.buyerLocation || defaultBuyerLoc,
        farmerLat: parsed.farmerLat || (isFarmerMysore ? defaultFarmerLat : undefined),
        farmerLon: parsed.farmerLon || (isFarmerMysore ? defaultFarmerLon : undefined),
        buyerLat: parsed.buyerLat || (isBuyerIndiranagar ? defaultBuyerLat : undefined),
        buyerLon: parsed.buyerLon || (isBuyerIndiranagar ? defaultBuyerLon : undefined),
        farmerName: parsed.farmerName || 'Ramesh Patel',
        buyerName: parsed.buyerName || 'Retail Mart Inc.',
        farmerAvatar: parsed.farmerAvatar || '',
        buyerAvatar: parsed.buyerAvatar || '',
      };
    }
    return {
      chatbotApiUrl: import.meta.env.VITE_CHATBOT_API_URL || '',
      chatbotAuthToken: import.meta.env.VITE_CHATBOT_AUTH_TOKEN || '',
      weatherApiKey: import.meta.env.VITE_WEATHER_API_KEY || '',
      farmerLocation: defaultFarmerLoc,
      buyerLocation: defaultBuyerLoc,
      farmerLat: defaultFarmerLoc.toLowerCase().includes('myso') || defaultFarmerLoc.toLowerCase().includes('mysu') ? defaultFarmerLat : undefined,
      farmerLon: defaultFarmerLoc.toLowerCase().includes('myso') || defaultFarmerLoc.toLowerCase().includes('mysu') ? defaultFarmerLon : undefined,
      buyerLat: defaultBuyerLoc.toLowerCase().includes('indira') ? defaultBuyerLat : undefined,
      buyerLon: defaultBuyerLoc.toLowerCase().includes('indira') ? defaultBuyerLon : undefined,
      farmerName: 'Ramesh Patel',
      buyerName: 'Retail Mart Inc.',
      farmerAvatar: '',
      buyerAvatar: '',
    };
  });

  const [currentView, setCurrentView] = useState<'farmer' | 'buyer'>(() => {
    return (localStorage.getItem('agro_view') as 'farmer' | 'buyer') || 'farmer';
  });

  // Raised modal states to allow voice control activation
  const [showForecastModal, setShowForecastModal] = useState(false);
  const [showPricesModal, setShowPricesModal] = useState(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatAutoVoice, setChatAutoVoice] = useState(false);

  // Sync state to localStorage
  useEffect(() => {
    localStorage.setItem('agro_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('agro_crops', JSON.stringify(crops));
  }, [crops]);

  useEffect(() => {
    localStorage.setItem('agro_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('agro_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('agro_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem('agro_view', currentView);
  }, [currentView]);

  const handleOpenChat = (autoVoice: boolean) => {
    setChatAutoVoice(autoVoice);
    setIsChatOpen(true);
  };

  const handleCloseChat = () => {
    setIsChatOpen(false);
    setChatAutoVoice(false);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Voice Command - Accept the first pending order for farmer Ramesh Patel
  const handleAcceptFirstOrder = () => {
    setOrders(prev => {
      const pendingIndex = prev.findIndex(o => o.status === 'Awaiting Approval' && (o.farmer === 'Ramesh Patel' || o.farmer === 'Mandya Farmer'));
      if (pendingIndex !== -1) {
        return prev.map((order, idx) => {
          if (idx === pendingIndex) {
            return { ...order, status: 'In Transit', eta: '35 mins' };
          }
          return order;
        });
      }
      return prev;
    });
  };

  const pendingOrdersCount = orders.filter(o => o.status === 'Awaiting Approval' && (o.farmer === 'Ramesh Patel' || o.farmer === 'Mandya Farmer')).length;

  return (
    <div className="min-h-screen bg-[#FFFBF0] flex flex-col relative pb-28">
      {/* Dynamic Main View */}
      {currentView === 'farmer' ? (
        <FarmerDashboard 
          crops={crops}
          setCrops={setCrops}
          orders={orders}
          setOrders={setOrders}
          settings={settings}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenChat={handleOpenChat}
          lang={lang}
          t={t}
          showForecastModal={showForecastModal}
          setShowForecastModal={setShowForecastModal}
          showPricesModal={showPricesModal}
          setShowPricesModal={setShowPricesModal}
        />
      ) : (
        <BuyerDashboard 
          crops={crops}
          orders={orders}
          setOrders={setOrders}
          cart={cart}
          setCart={setCart}
          settings={settings}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenChat={handleOpenChat}
          lang={lang}
          t={t}
        />
      )}

      {/* Persistent floating Glassmorphic Mode Toggle & Demo Control Bar */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-2xl bg-white/70 backdrop-blur-md border border-emerald-100/50 rounded-3xl p-3.5 shadow-2xl flex items-center justify-between gap-4">
        
        {/* Toggle Mode */}
        <div className="flex bg-stone-100 border border-stone-200/50 p-1 rounded-2xl relative shrink-0">
          <button 
            onClick={() => setCurrentView('farmer')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
              currentView === 'farmer' 
                ? 'bg-emerald-600 text-white shadow-md' 
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            🧑‍🌾 {t('farmer_view')}
            {pendingOrdersCount > 0 && (
              <span className="bg-orange-500 text-white rounded-full text-[9px] w-4 h-4 flex items-center justify-center font-black animate-pulse">
                {pendingOrdersCount}
              </span>
            )}
          </button>
          
          <button 
            onClick={() => setCurrentView('buyer')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
              currentView === 'buyer' 
                ? 'bg-[#10B981] text-white shadow-md' 
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            🛒 {t('buyer_view')}
            {cart.length > 0 && (
              <span className="bg-emerald-700 text-white rounded-full text-[9px] w-4 h-4 flex items-center justify-center font-black">
                {cart.length}
              </span>
            )}
          </button>
        </div>

        {/* Global Page-Language Dropdown Selector */}
        <div className="flex items-center gap-2 bg-white border border-stone-200 p-1.5 rounded-2xl shrink-0">
          <Languages className="w-4 h-4 text-emerald-600 ml-1" />
          <select 
            value={lang}
            onChange={(e) => setLang(e.target.value as SupportedLang)}
            className="text-xs font-bold outline-none text-stone-750 bg-transparent cursor-pointer pr-1"
          >
            <option value="en">English</option>
            <option value="kn">ಕನ್ನಡ</option>
            <option value="hi">हिंदी</option>
            <option value="te">తెలుగు</option>
            <option value="ta">தமிழ்</option>
          </select>
        </div>

        {/* Settings modal trigger */}
        <button 
          onClick={() => setIsSettingsOpen(true)}
          className="w-10 h-10 rounded-2xl bg-stone-105 hover:bg-stone-200 border border-stone-200 flex items-center justify-center text-stone-750 transition-all shrink-0"
          title={t('open_settings')}
        >
          <Settings className="w-4.5 h-4.5" />
        </button>
      </div>

      {/* Global Modals */}
      <SettingsPanel 
        settings={settings}
        onSave={(newSettings) => setSettings(newSettings)}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        t={t}
      />

      <ChatbotDrawer 
        isOpen={isChatOpen}
        onClose={handleCloseChat}
        settings={settings}
        mode={currentView}
        autoStartVoice={chatAutoVoice}
        lang={lang}
        onChangeLang={setLang}
        onAcceptOrder={handleAcceptFirstOrder}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onCloseSettings={() => setIsSettingsOpen(false)}
        onOpenWeather={() => setShowForecastModal(true)}
        onOpenPrices={() => setShowPricesModal(true)}
        onSwitchView={setCurrentView}
      />
    </div>
  );
}
