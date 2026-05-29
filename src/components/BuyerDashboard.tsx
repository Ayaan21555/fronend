import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, Mic, Filter, ShoppingCart, MessageCircle, Truck, 
  MapPin, Zap, CreditCard, FileText, Bot, X, Check,
  TrendingUp, Award, Star, Printer
} from 'lucide-react';
import { Product, Order, CartItem, AppSettings } from '../types';
import { SupportedLang } from '../translations';

interface BuyerDashboardProps {
  crops: any[]; // Farmer crop listings
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  settings: AppSettings;
  onOpenSettings: () => void;
  onOpenChat: (autoVoice: boolean) => void;
  lang: SupportedLang;
  t: (key: string) => string;
}

const translateQuantity = (qtyStr: string, t: (k: string) => string) => {
  if (!qtyStr) return '';
  return qtyStr.replace(/(Tons|kg|Kgs|Kg|Quintals|Boxes|Bags|pcs|boxs|box|qtl|pc)/gi, (match) => {
    let key = match;
    const lower = match.toLowerCase();
    if (lower === 'kg' || lower === 'kgs') key = 'Kg';
    else if (lower === 'tons') key = 'Tons';
    else if (lower === 'quintals') key = 'Quintals';
    else if (lower === 'boxes' || lower === 'boxs') key = 'Boxes';
    else if (lower === 'bags') key = 'Bags';
    else if (lower === 'pcs') key = 'pcs';
    else if (lower === 'box') key = 'box';
    else if (lower === 'qtl') key = 'qtl';
    else if (lower === 'pc') key = 'pc';
    return ' ' + t(key);
  });
};

export default function BuyerDashboard({
  crops,
  orders,
  setOrders,
  cart,
  setCart,
  settings,
  onOpenSettings,
  onOpenChat,
  lang,
  t
}: BuyerDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'price-asc' | 'price-desc' | 'distance' | 'none'>('none');
  const [showFilter, setShowFilter] = useState(false);
  const [organicOnly, setOrganicOnly] = useState(false);
  
  // Voice Search states
  const [isListening, setIsListening] = useState(false);
  const searchRecognitionRef = useRef<any>(null);

  // Modal states
  const [trackingOrder, setTrackingOrder] = useState<Order | null>(null);
  const [trackingMilestone, setTrackingMilestone] = useState(0);
  const [invoiceOrder, setInvoiceOrder] = useState<any>(null);
  const [autoBuyProduct, setAutoBuyProduct] = useState<Product | null>(null);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  // Setup Web Speech API for Search Bar Voice Search
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = lang === 'hi' ? 'hi-IN' : lang === 'kn' ? 'kn-IN' : lang === 'te' ? 'te-IN' : lang === 'ta' ? 'ta-IN' : 'en-US';

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setSearchQuery(transcript);
        }
      };

      rec.onerror = (err: any) => {
        console.error('Search voice recognition error:', err.error);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      searchRecognitionRef.current = rec;
    }
  }, [lang]);

  const startVoiceSearch = () => {
    if (!searchRecognitionRef.current) {
      alert("Voice search is not supported in this browser.");
      return;
    }
    try {
      searchRecognitionRef.current.start();
    } catch (e) {
      searchRecognitionRef.current.stop();
    }
  };

  // Static items combined with dynamic items uploaded by the farmer
  const staticProducts: Product[] = [
    {
      id: 101,
      name: "Ratnagiri Mangoes",
      farmer: "Anand Deshmukh",
      distance: 45,
      price: 650,
      unit: "box",
      quantity: "40 Boxes",
      image: "https://images.unsplash.com/photo-1550989460-0adf9ea622e2?auto=format&fit=crop&q=80&w=600",
      certified: "Bestseller"
    },
    {
      id: 102,
      name: "Sweet Golden Corn",
      farmer: "Lokesh Giri",
      distance: 8,
      price: 25,
      unit: "pc",
      quantity: "500 pcs",
      image: "https://images.unsplash.com/photo-1526318896980-cf78c088247c?auto=format&fit=crop&q=80&w=600",
      certified: null
    },
    {
      id: 103,
      name: "Basmati Paddy",
      farmer: "Gurnam Singh",
      distance: 120,
      price: 3200,
      unit: "qtl",
      quantity: "10 Tons",
      image: "https://images.unsplash.com/photo-1592919016327-519e27233ff0?auto=format&fit=crop&q=80&w=600",
      certified: null
    }
  ];

  // Map farmer listings to product structure
  const farmerProducts: Product[] = crops.map(crop => ({
    id: crop.id,
    name: crop.name,
    farmer: "Ramesh Patel",
    distance: 12,
    price: crop.price,
    unit: crop.priceUnit.replace('/', '').trim(),
    quantity: `${crop.quantity} ${crop.unit}`,
    image: crop.image,
    certified: "Organic"
  }));

  const allProducts = [...farmerProducts, ...staticProducts];

  // Filtering & Sorting logic
  const filteredProducts = allProducts
    .filter(product => {
      const query = searchQuery.toLowerCase();
      const matchesSearch = 
        product.name.toLowerCase().includes(query) ||
        product.farmer.toLowerCase().includes(query) ||
        (product.certified && product.certified.toLowerCase().includes(query));
      
      const matchesOrganic = organicOnly ? product.certified?.toLowerCase() === 'organic' : true;
      
      return matchesSearch && matchesOrganic;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'distance') return a.distance - b.distance;
      return 0;
    });

  // Cart operations
  const handleAddToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleRemoveFromCart = (productId: number) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const handleUpdateCartQty = (productId: number, qty: number) => {
    if (qty <= 0) {
      handleRemoveFromCart(productId);
      return;
    }
    setCart(prev => prev.map(item => 
      item.product.id === productId ? { ...item, quantity: qty } : item
    ));
  };

  // Pricing calculations
  const cartSubtotal = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const logisticsFee = cartSubtotal > 0 ? 120 + cart.reduce((sum, item) => sum + (item.product.distance * 20), 0) : 0;
  const gstTax = cartSubtotal * 0.05;
  const cartTotal = cartSubtotal + logisticsFee + gstTax;

  // Checkout Handler
  const handleCheckout = () => {
    if (cart.length === 0) return;

    const newOrders: Order[] = cart.map((item) => ({
      id: `AV-${9000 + Math.floor(Math.random() * 999)}`,
      crop: item.product.name,
      quantity: `${item.quantity} ${item.product.unit}s`,
      price: item.product.price * item.quantity,
      farmer: item.product.farmer,
      buyer: "Retail Mart Inc.",
      buyerLocation: settings.buyerLocation,
      status: 'Awaiting Approval',
      eta: null,
      distance: item.product.distance,
      orderDate: new Date().toLocaleDateString()
    }));

    setOrders(prev => [...newOrders, ...prev]);
    setCart([]);
    setCheckoutSuccess(true);
    setTimeout(() => {
      setCheckoutSuccess(false);
    }, 2500);
  };

  const handleTriggerAutoBuy = () => {
    const bestProduct = allProducts.reduce((best, current) => {
      return current.price < best.price ? current : best;
    }, allProducts[0]);
    setAutoBuyProduct(bestProduct);
  };

  const confirmAutoBuy = () => {
    if (!autoBuyProduct) return;
    const newOrder: Order = {
      id: `AV-AUTO-${Math.floor(Math.random() * 999)}`,
      crop: autoBuyProduct.name,
      quantity: `1 ${autoBuyProduct.unit}`,
      price: autoBuyProduct.price,
      farmer: autoBuyProduct.farmer,
      buyer: "Retail Mart Inc.",
      buyerLocation: settings.buyerLocation,
      status: 'Awaiting Approval',
      eta: null,
      distance: autoBuyProduct.distance,
      orderDate: new Date().toLocaleDateString()
    };
    
    setOrders(prev => [newOrder, ...prev]);
    setAutoBuyProduct(null);
    alert(`${t('auto_buy')} ${t('Completed')}: ${t(autoBuyProduct.farmer)} - ${t(autoBuyProduct.name)}`);
  };

  const handleChatWithFarmer = (product: Product) => {
    onOpenChat(false);
    setTimeout(() => {
      const input = document.querySelector('input[placeholder*="Ask"]') as HTMLInputElement;
      if (input) {
        input.value = `Hi ${product.farmer}, I am interested in your ${product.name}. Do you support logistics to ${settings.buyerLocation}?`;
        const event = new Event('input', { bubbles: true });
        input.dispatchEvent(event);
      }
    }, 400);
  };

  const startLiveTracking = (order: Order) => {
    setTrackingOrder(order);
    setTrackingMilestone(0);
  };

  useEffect(() => {
    let timer: any;
    if (trackingOrder) {
      timer = setInterval(() => {
        setTrackingMilestone(prev => {
          if (prev >= 3) {
            clearInterval(timer);
            return 3;
          }
          return prev + 1;
        });
      }, 3500);
    }
    return () => clearInterval(timer);
  }, [trackingOrder]);

  const milestones = [
    { name: t('milestone_1'), desc: `${t('leaving_farm_at')} ${t(settings.farmerLocation)}` },
    { name: t('milestone_2'), desc: t('in_transit_highway') },
    { name: t('milestone_3'), desc: t('passing_distribution') },
    { name: t('milestone_4'), desc: `${t('approaching_buyer_at')} ${t(settings.buyerLocation)}` }
  ];

  return (
    <div className="min-h-screen bg-[#FFFBF0] flex flex-col">
      {/* Navigation Header */}
      <nav className="sticky top-0 z-40 bg-[#FFFBF0]/85 backdrop-blur-md px-8 py-4 flex items-center gap-8 border-b border-emerald-100/30 shadow-sm">
        <div className="flex items-center gap-3 shrink-0">
          <a href="#" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-[#10B981] rounded-xl flex items-center justify-center text-white text-2xl shadow-lg shadow-emerald-500/20">
              🌿
            </div>
            <span className="text-2xl font-bold tracking-tight text-[#1A2E23]">{t('app_title')}</span>
          </a>
        </div>

        {/* Search Bar with voice dictation */}
        <div className="flex-1 flex items-center gap-3">
          <div className="flex-1 relative flex items-center bg-white rounded-2xl border border-emerald-100 px-4 py-2.5 shadow-sm hover:border-[#10B981] focus-within:border-[#10B981] transition-all group">
            <Search className="text-stone-400 w-5 h-5 mr-3 group-focus-within:text-[#10B981]" />
            <input 
              type="text" 
              placeholder={t('search_placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent w-full outline-none text-stone-700 font-semibold text-sm"
            />
            <button 
              onClick={startVoiceSearch}
              className={`p-2 rounded-xl transition-colors ${
                isListening 
                  ? 'bg-red-50 text-red-500 animate-pulse' 
                  : 'hover:bg-emerald-50 text-[#10B981]'
              }`}
              title="Voice Search"
            >
              <Mic className="w-5 h-5" />
            </button>
          </div>

          <button 
            onClick={() => setShowFilter(!showFilter)}
            className={`flex items-center gap-2 px-5 py-3.5 rounded-2xl font-bold text-sm transition-all border shadow-sm ${
              showFilter || organicOnly || sortBy !== 'none'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white border-emerald-100 text-[#1A2E23] hover:bg-emerald-50'
            }`}
          >
            <Filter className="w-4 h-4" />
            {t('filter_sort')}
          </button>
        </div>

        {/* User Profile */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 pl-6 border-l border-emerald-100">
            <div 
              onClick={onOpenSettings}
              className="text-right hidden md:block cursor-pointer"
            >
              <p className="text-sm font-bold text-slate-800">Retail Mart Inc.</p>
              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-wider flex items-center gap-1">
                <MapPin className="w-3 h-3 text-orange-500" />
                {settings.buyerLocation}
              </p>
            </div>
            <img 
              src="https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=150"
              alt="Profile"
              className="w-11 h-11 rounded-2xl bg-white border border-emerald-100 overflow-hidden shadow-sm hover:scale-105 transition-transform cursor-pointer"
              onClick={onOpenSettings}
            />
          </div>
        </div>
      </nav>

      {/* Filter Menu Drawer */}
      {showFilter && (
        <div className="bg-white border-b border-emerald-100/50 p-6 shadow-inner animate-slideDown max-w-5xl mx-auto w-full mt-2 rounded-3xl grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <h4 className="text-xs font-black text-stone-400 uppercase tracking-widest">Sort Commodity</h4>
            <div className="flex flex-wrap gap-2">
              {[
                { label: t('None'), val: 'none' },
                { label: t('Cheapest Price'), val: 'price-asc' },
                { label: t('Highest Price'), val: 'price-desc' },
                { label: t('Closest Distance'), val: 'distance' }
              ].map(opt => (
                <button
                  key={opt.val}
                  onClick={() => setSortBy(opt.val as any)}
                  className={`text-xs font-bold px-3 py-2 rounded-xl border transition-all ${
                    sortBy === opt.val 
                      ? 'bg-[#1A2E23] border-[#1A2E23] text-white' 
                      : 'bg-stone-50 border-stone-100 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-black text-stone-400 uppercase tracking-widest">{t('Farming Filter')}</h4>
            <button
              onClick={() => setOrganicOnly(!organicOnly)}
              className={`flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border transition-all ${
                organicOnly 
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                  : 'bg-stone-50 border-stone-100 text-stone-600'
              }`}
            >
              <Award className={`w-4 h-4 ${organicOnly ? 'text-emerald-600' : 'text-stone-400'}`} />
              {t('Organic Certified Only')}
            </button>
          </div>

          <div className="flex items-end justify-end">
            <button 
              onClick={() => {
                setSortBy('none');
                setOrganicOnly(false);
                setSearchQuery('');
              }}
              className="text-xs font-bold text-red-500 hover:underline"
            >
              {t('clear_all_filters')}
            </button>
          </div>
        </div>
      )}

      {/* Main Panel grid */}
      <main className="flex-1 p-8 grid grid-cols-12 gap-8 max-w-7xl mx-auto w-full">
        {/* Left Column - Products & Feed */}
        <div className="col-span-12 lg:col-span-8 space-y-8">
          
          {/* AI Procurement Widget */}
          <section className="bg-gradient-to-r from-[#10B981] to-[#059669] rounded-[2.5rem] p-8 text-white flex flex-col md:flex-row items-center justify-between shadow-xl shadow-emerald-900/10 relative overflow-hidden">
            <div className="relative z-10 space-y-2 max-w-md">
              <div className="flex items-center gap-2 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full w-fit">
                <Star className="text-yellow-300 w-4 h-4 fill-current animate-spin-slow" />
                <span className="text-[10px] font-black uppercase tracking-widest">{t('ai_procurement')}</span>
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight">{t('tomato_price_alert').split('.')[0] + '!'}</h2>
              <p className="text-emerald-50 text-sm font-semibold opacity-95">{t('tomato_price_alert').split('.').slice(1).join('.')}</p>
            </div>
            <button 
              onClick={handleTriggerAutoBuy}
              className="relative z-10 mt-6 md:mt-0 bg-[#F97316] hover:bg-orange-600 text-white px-8 py-4.5 rounded-2xl font-black text-sm flex items-center gap-2 transition-all shadow-2xl animate-pulse"
            >
              <Zap className="w-5 h-5 fill-current" />
              {t('auto_buy')}
            </button>
            <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
          </section>

          {/* Fresh Marketplace Feed */}
          <section className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-extrabold text-[#1A2E23]">{t('fresh_marketplace')}</h2>
              <span className="text-xs font-bold text-stone-500 bg-stone-250/50 px-3 py-1 rounded-full border border-stone-200">
                {filteredProducts.length} {t('items_nearby')}
              </span>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-stone-100 rounded-[2rem] p-12 text-center space-y-3">
                <p className="text-stone-400 text-lg font-bold">{t('no_crops')}</p>
                <button 
                  onClick={() => setSearchQuery('')}
                  className="bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-xl"
                >
                  {t('clear_filters')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 animate-fadeIn">
                {filteredProducts.map((product) => (
                  <div key={product.id} className="bg-white rounded-[2.5rem] p-6 border border-emerald-100/50 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group flex flex-col justify-between h-[420px]">
                    <div>
                      <div className="relative aspect-[4/3] rounded-[2rem] overflow-hidden mb-4 border border-stone-100">
                        <img 
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {product.certified && (
                          <div className="absolute top-4 right-4 bg-white/95 backdrop-blur px-3 py-1.5 rounded-xl text-[9px] font-black uppercase text-[#10B981] border border-emerald-50 flex items-center gap-1 shadow-md">
                            <Award className="w-3 h-3 text-[#10B981]" />
                            {t(product.certified)}
                          </div>
                        )}
                      </div>

                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-xl font-bold text-[#1A2E23] leading-snug">{t(product.name)}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs font-bold text-stone-600">{t(product.farmer)}</span>
                            <span className="text-xs text-stone-400 font-medium">• {product.distance} {t('km away')}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-black text-emerald-600 leading-none">₹{product.price}</p>
                          <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">/{t(product.unit)}</span>
                          <p className="text-[10px] font-bold text-[#1A2E23] bg-emerald-50 px-2 py-0.5 rounded-full mt-1.5 w-fit ml-auto">
                            {translateQuantity(product.quantity, t)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-3 mt-4">
                      <button 
                        onClick={() => handleAddToCart(product)}
                        className="flex-1 bg-[#10B981] hover:bg-emerald-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-100 hover:scale-[1.01] transition-all"
                      >
                        <ShoppingCart className="w-5 h-5" />
                        {t('add_to_cart')}
                      </button>
                      <button 
                        onClick={() => handleChatWithFarmer(product)}
                        className="w-14 h-14 bg-emerald-50 text-[#10B981] rounded-2xl flex items-center justify-center hover:bg-emerald-100 transition-colors border border-emerald-100/50"
                        title={t('chat_farmer')}
                      >
                        <MessageCircle className="w-6 h-6" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column - Orders & Cart */}
        <aside className="col-span-12 lg:col-span-4 space-y-8">
          {/* Checkout Success Banner */}
          {checkoutSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 flex items-center gap-3 animate-bounce">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white shrink-0">
                <Check className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-emerald-800">{t('Checkout Success!')}</p>
                <p className="text-xs font-semibold text-emerald-600">{t('Pending order sent to farmer dashboard.')}</p>
              </div>
            </div>
          )}

          {/* Active Orders */}
          <section className="bg-white border border-emerald-100/70 rounded-[2.5rem] p-8 shadow-sm h-fit space-y-6">
            <h2 className="text-2xl font-bold text-[#1A2E23]">{t('active_orders')}</h2>
            
            {orders.length === 0 ? (
              <p className="text-xs font-bold text-stone-400 text-center py-6 uppercase tracking-wider">{t('no_active_orders')}</p>
            ) : (
              <div className="space-y-6 max-h-[360px] overflow-y-auto pr-1">
                {orders.map((order) => (
                  <div key={order.id} className="relative pl-6 border-l-2 border-emerald-200">
                    <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 bg-[#10B981] rounded-full"></div>
                    <div className="mb-2">
                      <div className="flex justify-between items-start">
                        <h4 className="font-bold text-sm text-[#1A2E23]">{t('order')} #{order.id}</h4>
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded tracking-wide ${
                          order.status === 'Awaiting Approval' 
                            ? 'bg-amber-50 text-amber-600' 
                             : order.status === 'In Transit' 
                            ? 'bg-emerald-50 text-emerald-600' 
                            : order.status === 'Rejected'
                            ? 'bg-red-50 text-red-500'
                            : 'bg-stone-50 text-stone-600'
                        }`}>
                          {order.status === 'Awaiting Approval' ? t('pending') : order.status === 'In Transit' ? t('order_dispatched') : t('order_rejected')}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-stone-500 mt-0.5">
                        {translateQuantity(order.quantity, t)} {t(order.crop)} • {t('seller')}: {t(order.farmer)}
                      </p>
                    </div>

                    {order.status === 'In Transit' && (
                      <div className="space-y-2 mt-3 bg-stone-50 p-3 rounded-2xl border border-stone-100">
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#10B981]" />
                          <span className="text-[10px] font-bold text-stone-500">{t('dispatch_transit_in_progress')}</span>
                        </div>
                        <button 
                          onClick={() => startLiveTracking(order)}
                          className="w-full bg-[#1A2E23] text-white py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow"
                        >
                          📍 {t('track_truck')}
                        </button>
                      </div>
                    )}

                    {/* GST Invoice Generation Button */}
                    <button 
                      onClick={() => setInvoiceOrder(order)}
                      className="text-[10px] font-black text-emerald-600 hover:text-emerald-700 tracking-widest uppercase mt-2.5 flex items-center gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {t('generate_invoice')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Cart Summary */}
          <section className="bg-[#FEFCE8] border border-amber-100 rounded-[2.5rem] p-8 shadow-sm space-y-6">
            <h2 className="text-2xl font-bold text-[#1A2E23]">{t('cart_summary')}</h2>
            
            {cart.length === 0 ? (
              <div className="text-center py-6">
                <ShoppingCart className="w-10 h-10 text-amber-300 mx-auto opacity-70 mb-2" />
                <p className="text-sm font-bold text-stone-500">{t('cart_empty')}</p>
              </div>
            ) : (
              <>
                <div className="space-y-4 max-h-[220px] overflow-y-auto pr-1">
                  {cart.map((item) => (
                    <div key={item.product.id} className="flex justify-between items-center border-b border-amber-200/50 pb-3 gap-2">
                      <div className="flex-1">
                        <h4 className="font-bold text-sm text-[#1A2E23] leading-snug">{t(item.product.name)}</h4>
                        <p className="text-[10px] text-stone-500 font-bold">{t('seller')}: {t(item.product.farmer)}</p>
                      </div>
                      
                      {/* Quantity Controls */}
                      <div className="flex items-center gap-2.5 bg-white/70 border border-amber-200 px-2 py-1 rounded-xl shrink-0">
                        <button 
                          onClick={() => handleUpdateCartQty(item.product.id, item.quantity - 1)}
                          className="w-5 h-5 font-bold flex items-center justify-center text-stone-500 hover:text-stone-800"
                        >
                          -
                        </button>
                        <span className="text-xs font-bold text-stone-850 w-4 text-center">{item.quantity}</span>
                        <button 
                          onClick={() => handleUpdateCartQty(item.product.id, item.quantity + 1)}
                          className="w-5 h-5 font-bold flex items-center justify-center text-stone-500 hover:text-stone-800"
                        >
                          +
                        </button>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-[#1A2E23]">₹{(item.product.price * item.quantity).toLocaleString()}</p>
                        <button 
                          onClick={() => handleRemoveFromCart(item.product.id)}
                          className="text-[9px] text-red-500 font-bold hover:underline"
                        >
                          {t('remove')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3.5 pt-3 border-t border-amber-200/80">
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-stone-500">{t('subtotal')} ({cart.length} items)</span>
                    <span className="text-[#1A2E23]">₹{cartSubtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-stone-500">{t('logistics')}</span>
                    <span className="text-[#1A2E23]">₹{logisticsFee.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-stone-500">{t('gst_tax')}</span>
                    <span className="text-[#1A2E23]">₹{gstTax.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="pt-3 border-t border-amber-300 flex justify-between items-center">
                    <span className="text-md font-bold text-[#1A2E23]">{t('total_amount')}</span>
                    <span className="text-2xl font-black text-emerald-600">₹{cartTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <button 
                    onClick={handleCheckout}
                    className="w-full bg-[#10B981] hover:bg-emerald-600 text-white py-4.5 rounded-2xl font-black text-base flex items-center justify-center gap-2 transition-all shadow-xl shadow-emerald-200"
                  >
                    <CreditCard className="w-5 h-5" />
                    {t('checkout')}
                  </button>
                </div>
              </>
            )}
          </section>
        </aside>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-emerald-100 py-10 mt-12">
        <div className="max-w-7xl mx-auto px-8 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#10B981] rounded-lg flex items-center justify-center text-white text-xl">
              🌿
            </div>
            <span className="text-xl font-bold tracking-tight text-[#1A2E23]">{t('app_title')} Marketplace</span>
          </div>
          <p className="text-stone-400 text-xs font-black uppercase tracking-wider">© 2026 AGROVISION INDIA. ALL TRANSACTIONS PROTECTED.</p>
          <div className="flex gap-8">
            <a href="#" className="text-stone-500 hover:text-[#10B981] font-bold text-xs">B2B Support</a>
            <a href="#" className="text-stone-500 hover:text-[#10B981] font-bold text-xs">Terms of Service</a>
          </div>
        </div>
      </footer>

      {/* Procurement Assistant FAB (Text Mode chat launcher) */}
      <button 
        onClick={() => onOpenChat(false)}
        className="fixed bottom-8 right-8 w-16 h-16 bg-[#F97316] text-white rounded-2xl shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all group z-40 shadow-orange-500/20"
      >
        <Bot className="w-7 h-7" />
        <span className="absolute right-20 bg-[#1A2E23] text-white px-4 py-2 rounded-xl text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-2xl pointer-events-none">
          {t('app_title')} AI
        </span>
      </button>

      {/* AUTO-BUY Confirmation Dialog */}
      {autoBuyProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border border-stone-100 rounded-[2rem] p-6 shadow-2xl relative">
            <h3 className="text-xl font-bold text-stone-850 mb-3 flex items-center gap-2">
              <Zap className="text-amber-500 w-5 h-5 fill-current" />
              Confirm Auto-Buy
            </h3>
            <p className="text-xs text-stone-500 font-medium mb-4">
              AI has selected the best bargain deal currently online in your region.
            </p>

            <div className="bg-stone-50 border border-stone-100 p-4 rounded-2xl flex gap-3 items-center mb-6">
              <img src={autoBuyProduct.image} alt={autoBuyProduct.name} className="w-16 h-16 object-cover rounded-xl shrink-0" />
              <div>
                <h4 className="font-bold text-stone-800 text-sm leading-snug">{t(autoBuyProduct.name)}</h4>
                <p className="text-xs text-stone-500">{t('seller')}: {t(autoBuyProduct.farmer)}</p>
                <p className="text-sm font-black text-emerald-600 mt-1">₹{autoBuyProduct.price}/{t(autoBuyProduct.unit)}</p>
              </div>
            </div>

            <div className="flex gap-2">
              <button 
                onClick={() => setAutoBuyProduct(null)}
                className="flex-1 bg-stone-100 text-stone-750 font-bold py-3 rounded-xl text-xs"
              >
                {t('cancel')}
              </button>
              <button 
                onClick={confirmAutoBuy}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-xs"
              >
                {t('Confirm Purchase')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* interactive GPS tracking Map Modal */}
      {trackingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-white border border-stone-100 rounded-[2.5rem] p-8 shadow-2xl relative">
            <button 
              onClick={() => setTrackingOrder(null)}
              className="absolute top-6 right-6 w-10 h-10 rounded-xl hover:bg-stone-50 flex items-center justify-center text-stone-400"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-2xl font-bold text-stone-850 mb-1 flex items-center gap-2">
              <Truck className="text-emerald-600 w-6 h-6 animate-bounce" />
              {t('gps_tracking')}
            </h3>
            <p className="text-xs font-bold text-stone-400 mb-6 uppercase tracking-wider">Order #{trackingOrder.id} • {trackingOrder.crop}</p>

            <div className="h-44 w-full bg-emerald-50 rounded-2xl relative border border-emerald-100 overflow-hidden flex items-center justify-center mb-6">
              <div className="absolute inset-0 bg-grid-pattern opacity-10"></div>
              
              <div className="h-1.5 w-2/3 bg-stone-250 rounded-full relative">
                <div 
                  className="h-full bg-emerald-500 rounded-full transition-all duration-1000"
                  style={{ width: `${(trackingMilestone / 3) * 100}%` }}
                ></div>
                
                <div className="absolute -left-3 -top-2.5 w-6.5 h-6.5 bg-emerald-600 rounded-full border-4 border-white flex items-center justify-center shadow-lg" title={settings.farmerLocation}>
                  <span className="text-[10px] leading-none">🧑‍🌾</span>
                </div>

                <div 
                  className="absolute -top-4 w-9 h-9 bg-white border-2 border-emerald-500 rounded-full flex items-center justify-center shadow-2xl transition-all duration-1000 -translate-x-1/2"
                  style={{ left: `${(trackingMilestone / 3) * 100}%` }}
                >
                  <Truck className="w-4.5 h-4.5 text-emerald-600 animate-pulse" />
                </div>

                <div className="absolute -right-3 -top-2.5 w-6.5 h-6.5 bg-orange-500 rounded-full border-4 border-white flex items-center justify-center shadow-lg" title={settings.buyerLocation}>
                  <span className="text-[10px] leading-none">🏢</span>
                </div>
              </div>

              <div className="absolute bottom-3 left-3 right-3 bg-white/90 backdrop-blur border border-emerald-100 px-3 py-1.5 rounded-xl flex justify-between text-[10px] font-black uppercase text-stone-500">
                <span>{t('leaving_farm_at').replace(':', '')}: {t(settings.farmerLocation)}</span>
                <span className="text-emerald-700">{t('delivery_distance')}: {trackingOrder.distance} km</span>
                <span>{t('approaching_buyer_at').replace(':', '')}: {t(settings.buyerLocation)}</span>
              </div>
            </div>

            <div className="space-y-4">
              {milestones.map((ms, idx) => (
                <div key={idx} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-colors shrink-0 ${
                      idx <= trackingMilestone 
                        ? 'bg-emerald-500 border-emerald-500 text-white' 
                        : 'border-stone-200 text-stone-400 bg-white'
                    }`}>
                      {idx <= trackingMilestone ? '✓' : idx + 1}
                    </div>
                    {idx < milestones.length - 1 && (
                      <div className={`w-0.5 h-8 ${idx < trackingMilestone ? 'bg-emerald-500' : 'bg-stone-200'}`}></div>
                    )}
                  </div>
                  <div>
                    <h4 className={`text-sm font-bold ${idx <= trackingMilestone ? 'text-stone-850' : 'text-stone-400'}`}>{ms.name}</h4>
                    <p className="text-xs text-stone-400 font-semibold">{ms.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <button 
              onClick={() => setTrackingOrder(null)}
              className="w-full bg-[#1A2E23] hover:bg-emerald-950 text-white font-bold py-3.5 rounded-2xl mt-6 transition-all"
            >
              {t('close')}
            </button>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg bg-white border border-stone-100 rounded-[2.5rem] p-8 shadow-2xl relative">
            <button 
              onClick={() => setInvoiceOrder(null)}
              className="absolute top-6 right-6 w-10 h-10 rounded-xl hover:bg-stone-50 flex items-center justify-center text-stone-400 print:hidden"
            >
              <X className="w-5 h-5" />
            </button>

            <div id="gst-invoice-pane" className="space-y-6 font-mono p-2">
              <div className="text-center border-b-2 border-dashed border-stone-200 pb-4">
                <h2 className="text-xl font-bold uppercase tracking-wide">{t('invoice_title')}</h2>
                <p className="text-xs text-stone-500">{t('Government Certified B2B Agriculture GST invoice')}</p>
                <p className="text-[10px] text-stone-400 mt-1">{t('placed_on')}: {invoiceOrder.orderDate} • Inv #: {invoiceOrder.id}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-[10px] border-b border-stone-100 pb-4">
                <div>
                  <p className="font-bold text-stone-400 uppercase">{t('seller')}:</p>
                  <p className="font-black text-stone-700">{t(invoiceOrder.farmer)}</p>
                  <p className="text-stone-500">FARM ID: APMC-{invoiceOrder.farmer.length * 123}</p>
                  <p className="text-stone-500">{t(settings.farmerLocation)}</p>
                </div>
                <div>
                  <p className="font-bold text-stone-400 uppercase">{t('buyer')}:</p>
                  <p className="font-black text-stone-700">{t(invoiceOrder.buyer)}</p>
                  <p className="text-stone-500">GSTIN: 29AABCX8904M1Z2</p>
                  <p className="text-stone-500">{t(invoiceOrder.buyerLocation)}</p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between font-bold text-stone-500 uppercase border-b border-stone-100 pb-1.5 text-[10px]">
                  <span>{t('item_desc')}</span>
                  <span className="w-24 text-right">{t('qty')}</span>
                  <span className="w-20 text-right">{t('Amount')}</span>
                </div>
                
                <div className="flex justify-between font-bold text-stone-700">
                  <span>{t(invoiceOrder.crop)} (APMC Grade-A)</span>
                  <span className="w-24 text-right">{translateQuantity(invoiceOrder.quantity, t)}</span>
                  <span className="w-20 text-right">₹{invoiceOrder.price.toLocaleString()}</span>
                </div>

                <div className="pt-3 border-t border-dashed border-stone-100 space-y-1.5 text-[10px] text-stone-500 font-bold">
                  <div className="flex justify-between">
                    <span>{t('taxable_val')}</span>
                    <span>₹{invoiceOrder.price.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('CGST on Produce (2.5%)')}</span>
                    <span>₹{(invoiceOrder.price * 0.025).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('SGST on Produce (2.5%)')}</span>
                    <span>₹{(invoiceOrder.price * 0.025).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-stone-700 font-black border-t border-stone-100 pt-2 text-xs">
                    <span>{t('invoice_net')}</span>
                    <span>₹{(invoiceOrder.price * 1.05).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="text-center text-[9px] text-stone-400 pt-4 border-t border-dashed border-stone-200">
                <p className="font-bold">{t('esign')}</p>
                <p className="mt-1">{t('invoice_conforms')}</p>
              </div>
            </div>

            <div className="flex gap-2 mt-6 print:hidden">
              <button 
                onClick={() => setInvoiceOrder(null)}
                className="flex-1 bg-stone-100 text-stone-750 font-bold py-3 rounded-xl text-xs"
              >
                {t('close')}
              </button>
              <button 
                onClick={() => {
                  window.print();
                }}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                {t('print')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
