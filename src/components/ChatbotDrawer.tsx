import React, { useState, useEffect, useRef } from 'react';
import { X, Mic, Send, Volume2, VolumeX, Sparkles, Languages, HelpCircle } from 'lucide-react';
import { ChatMessage, AppSettings } from '../types';
import { SupportedLang, TRANSLATIONS } from '../translations';

interface ChatbotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  mode: 'farmer' | 'buyer';
  autoStartVoice?: boolean;
  lang: SupportedLang;
  onChangeLang: (lang: SupportedLang) => void;
  onAcceptOrder: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onOpenWeather: () => void;
  onOpenPrices: () => void;
  onSwitchView: (view: 'farmer' | 'buyer') => void;
}

const SUPPORTED_LANGUAGES = [
  { code: 'en-US', name: 'English', native: 'English', value: 'en', placeholder: 'Ask anything...' },
  { code: 'kn-IN', name: 'Kannada', native: 'ಕನ್ನಡ', value: 'kn', placeholder: 'ಏನನ್ನಾದರೂ ಕೇಳಿ...' },
  { code: 'hi-IN', name: 'Hindi', native: 'हिंदी', value: 'hi', placeholder: 'कुछ भी पूछें...' },
  { code: 'te-IN', name: 'Telugu', native: 'తెలుగు', value: 'te', placeholder: 'ఏదైనా అడగండి...' },
  { code: 'ta-IN', name: 'Tamil', native: 'தமிழ்', value: 'ta', placeholder: 'ஏதாவது கேளுங்கள்...' }
];

export default function ChatbotDrawer({
  isOpen,
  onClose,
  settings,
  mode,
  autoStartVoice = false,
  lang,
  onChangeLang,
  onAcceptOrder,
  onOpenSettings,
  onCloseSettings,
  onOpenWeather,
  onOpenPrices,
  onSwitchView
}: ChatbotDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [selectedLang, setSelectedLang] = useState('en-US');
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  
  const t = (key: string): string => {
    return TRANSLATIONS[lang]?.[key] || TRANSLATIONS['en']?.[key] || key;
  };
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Sync selected voice language with main app language
  useEffect(() => {
    const matched = SUPPORTED_LANGUAGES.find(l => l.value === lang);
    if (matched) {
      setSelectedLang(matched.code);
    }
  }, [lang]);

  // Initialize messages
  useEffect(() => {
    const welcomeText = mode === 'farmer' 
      ? t('farmer_welcome')
      : t('buyer_welcome');
    
    setMessages([
      {
        id: 'welcome',
        sender: 'ai',
        text: welcomeText,
        timestamp: new Date()
      }
    ]);
  }, [mode, lang]);

  // Handle autoStartVoice
  useEffect(() => {
    if (isOpen && autoStartVoice) {
      const timer = setTimeout(() => {
        startSpeechRecognition();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoStartVoice]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Speech Recognition Setup
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      
      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInputText(transcript);
          // Auto send spoken text
          handleSend(transcript);
        }
      };

      rec.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [selectedLang]);

  // Handle speaking responses
  const speak = (text: string, langCode: string) => {
    if (isMuted || !('speechSynthesis' in window)) return;
    
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = langCode.split('-')[0];
    const voice = voices.find(v => v.lang.startsWith(langPrefix));
    if (voice) {
      utterance.voice = voice;
    }
    
    window.speechSynthesis.speak(utterance);
  };

  const startSpeechRecognition = () => {
    if (!recognitionRef.current) {
      alert("Voice recognition is not supported in this browser. Please try Google Chrome.");
      return;
    }
    try {
      recognitionRef.current.lang = selectedLang;
      recognitionRef.current.start();
    } catch (e) {
      recognitionRef.current.stop();
    }
  };

  const detectLanguage = (text: string): string => {
    if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN'; // Kannada
    if (/[\u0900-\u097F]/.test(text)) return 'hi-IN'; // Hindi
    if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN'; // Telugu
    if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN'; // Tamil
    return 'en-US';
  };

  const getSimulatedResponse = (text: string, langCode: string): { reply: string; replyLang: string } => {
    const cleanText = text.toLowerCase().trim();
    
    if (langCode === 'kn-IN') {
      if (cleanText.includes('ಮಳೆ') || cleanText.includes('ಹವಾಮಾನ') || cleanText.includes('weather') || cleanText.includes('rain')) {
        return {
          reply: "ನಾಳೆ ಮೈಸೂರಿನಲ್ಲಿ ಸಂಜೆ ಭಾರಿ ಮಳೆಯಾಗುವ ಮುನ್ಸೂಚನೆ ಇದೆ. ಕೀಟನಾಶಕ ಸಿಂಪಡಣೆಯನ್ನು ಮುಂದೂಡಲು ಮತ್ತು ಚರಂಡಿಗಳನ್ನು ಸ್ವಚ್ಛಗೊಳಿಸಲು ನಾವು ಶಿಫಾರಸು ಮಾಡುತ್ತೇವೆ.",
          replyLang: 'kn-IN'
        };
      }
      if (cleanText.includes('ಬೆಲೆ') || cleanText.includes('ಗೋಧಿ') || cleanText.includes('wheat') || cleanText.includes('price')) {
        return {
          reply: "ಗೋಧಿಯ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಪ್ರಸ್ತುತ ಕ್ವಿಂಟಾಲ್‌ಗೆ ₹2,450 ಆಗಿದೆ. ಕ್ಯಾರೆಟ್ ಕೆಜಿಗೆ ₹45 ಆಗಿದೆ.",
          replyLang: 'kn-IN'
        };
      }
      return {
        reply: "ನಮಸ್ತೆ! ಕೃಷಿ ಸಲಹೆ, ಮಾರುಕಟ್ಟೆ ಬೆಲೆಗಳು ಅಥವಾ ಹವಾಮಾನ ನವೀಕರಣಗಳಿಗಾಗಿ ದಯವಿಟ್ಟು ಕೇಳಿ. ನಾನು ನಿಮಗೆ ಸಹಾಯ ಮಾಡಲು ಸಿದ್ಧನಿದ್ದೇನೆ.",
        replyLang: 'kn-IN'
      };
    }

    if (langCode === 'hi-IN') {
      if (cleanText.includes('बारिश') || cleanText.includes('मौसम') || cleanText.includes('weather') || cleanText.includes('rain')) {
        return {
          reply: "कल शाम मैसूर में भारी बारिश की संभावना है। पानी के बहाव से बचने के लिए कीटनाशकों का छिड़काव टालने की सलाह दी जाती है।",
          replyLang: 'hi-IN'
        };
      }
      if (cleanText.includes('भाव') || cleanText.includes('दाम') || cleanText.includes('गेहूं') || cleanText.includes('wheat') || cleanText.includes('price')) {
        return {
          reply: "सोना मसूरी गेहूं की कीमत आज ₹2,450 प्रति क्विंटल है, और लाल गाजर की कीमत ₹45 प्रति किलोग्राम है।",
          replyLang: 'hi-IN'
        };
      }
      return {
        reply: "नमस्ते! मैं एग्रोविज़न कृषक सहायक हूँ। फसलों की देखभाल, बाजार मूल्य, या मौसम की जानकारी के लिए बेझिँझक पूछें।",
        replyLang: 'hi-IN'
      };
    }

    if (langCode === 'te-IN') {
      if (cleanText.includes('వర్షం') || cleanText.includes('వాతావరణం') || cleanText.includes('weather') || cleanText.includes('rain')) {
        return {
          reply: "రేపు సాయంత్రం మైసూర్ లో భారీ వర్షం పడే అవకాశం ఉంది. పురుగుమందుల పిచికారీని వాయిదా వేయండి.",
          replyLang: 'te-IN'
        };
      }
      if (cleanText.includes('ధర') || cleanText.includes('గోధుమ') || cleanText.includes('wheat') || cleanText.includes('price')) {
        return {
          reply: "గోధుమల ధర క్వింటాల్‌కు ₹2,450 మరియు క్యారెట్ ధర కిలోకు ₹45 గా ఉంది.",
          replyLang: 'te-IN'
        };
      }
      return {
        reply: "నమస్తే! నేను మీకు పంటల సమాచారం, స్థానిక మార్కెట్ ధరలు మరియు వాతావరణ అప్‌డేట్స్‌ అందించగలను.",
        replyLang: 'te-IN'
      };
    }

    if (langCode === 'ta-IN') {
      if (cleanText.includes('மழை') || cleanText.includes('வானிலை') || cleanText.includes('weather') || cleanText.includes('rain')) {
        return {
          reply: "நாளை மாலை மைசூரில் கனமழை பெய்ய வாய்ப்புள்ளது. பூச்சிக்கொல்லி தெளிப்பதைத் தள்ளிப்போடுங்கள்.",
          replyLang: 'ta-IN'
        };
      }
      if (cleanText.includes('விலை') || cleanText.includes('கோதுமை') || cleanText.includes('wheat') || cleanText.includes('price')) {
        return {
          reply: "கோதுமையின் சந்தை விலை குவிண்டாலுக்கு ₹2,450 ஆகும். கேரட் கிலோ ₹45 ஆகும்.",
          replyLang: 'ta-IN'
        };
      }
      return {
        reply: "வணக்கம்! விவசாய ஆலோசனைகள், சந்தை நிலவரங்கள் மற்றும் வானிலை விவரங்களை அறிய என்னிடம் கேளுங்கள்.",
        replyLang: 'ta-IN'
      };
    }

    // Default English responder
    if (mode === 'farmer') {
      if (cleanText.includes('weather') || cleanText.includes('rain') || cleanText.includes('forecast')) {
        return {
          reply: "Currently 23°C in Mysore. Rains are expected tomorrow evening. Hold off pesticide application.",
          replyLang: 'en-US'
        };
      }
      if (cleanText.includes('price') || cleanText.includes('market') || cleanText.includes('wheat') || cleanText.includes('carrot')) {
        return {
          reply: "Your Sona Masuri Wheat is listed at ₹2,450/q. Mandi trends show wheat prices rose by 4% this week. Carrots are steady at ₹45/kg.",
          replyLang: 'en-US'
        };
      }
      if (cleanText.includes('sow') || cleanText.includes('plant')) {
        return {
          reply: "Given cool nights and moist soil in Mysore, it is an excellent time to sow winter crops like carrots or prepare seed beds for wheat.",
          replyLang: 'en-US'
        };
      }
      return {
        reply: "I am your AgroVision Farmer Companion. Ask me about weather advisories, crop prices, or speak in Kannada, Hindi, Telugu, or Tamil.",
        replyLang: 'en-US'
      };
    } else {
      if (cleanText.includes('tomato') || cleanText.includes('price') || cleanText.includes('buy')) {
        return {
          reply: "Tomato prices are down 10% today. It is recommended to click 'Auto-Buy' to secure inventory before prices rise by the weekend.",
          replyLang: 'en-US'
        };
      }
      if (cleanText.includes('carrot') || cleanText.includes('organic')) {
        return {
          reply: "Ramesh Patel has Organic Premium Red Carrots available (1.2 Tons in stock) just 12 km away, priced at ₹45/kg.",
          replyLang: 'en-US'
        };
      }
      return {
        reply: "How can I help you? I can locate nearby sellers, verify organic certificates, or calculate GST invoices.",
        replyLang: 'en-US'
      };
    }
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = overrideText || inputText;
    if (!textToSend.trim()) return;

    const userMessageId = Math.random().toString();
    const detectedLang = detectLanguage(textToSend);
    
    // Update local drop down if a specific script is typed/spoken
    const matchedLang = SUPPORTED_LANGUAGES.find(l => l.code === detectedLang);
    if (matchedLang && matchedLang.code !== selectedLang) {
      setSelectedLang(matchedLang.code);
      onChangeLang(matchedLang.value as SupportedLang);
    }

    const newUserMsg: ChatMessage = {
      id: userMessageId,
      sender: 'user',
      text: textToSend,
      language: detectedLang,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newUserMsg]);
    setInputText('');
    setIsTyping(true);

    const cleanText = textToSend.toLowerCase().trim();

    // ==========================================
    // 🎤 INTERCEPT INTEGRATED VOICE APP-COMMANDS
    // ==========================================

    // 1. Language Change Commands
    if (cleanText.includes('change language to hindi') || cleanText.includes('भाषा हिंदी') || cleanText.includes('हिंदी में बदलें')) {
      onChangeLang('hi');
      const msg = "भाषा बदलकर हिंदी कर दी गई है।";
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, 'hi-IN');
      setIsTyping(false);
      return;
    }
    if (cleanText.includes('change language to kannada') || cleanText.includes('ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಿ') || cleanText.includes('ಕನ್ನಡ ಭಾಷೆ')) {
      onChangeLang('kn');
      const msg = "ಭಾಷೆಯನ್ನು ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ.";
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, 'kn-IN');
      setIsTyping(false);
      return;
    }
    if (cleanText.includes('change language to telugu') || cleanText.includes('తెలుగులోకి') || cleanText.includes('తెలుగు భాష')) {
      onChangeLang('te');
      const msg = "భాష తెలుగులోకి మార్చబడింది.";
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, 'te-IN');
      setIsTyping(false);
      return;
    }
    if (cleanText.includes('change language to tamil') || cleanText.includes('தமிழுக்கு') || cleanText.includes('தமிழ் ಭಾಷೆ')) {
      onChangeLang('ta');
      const msg = "மொழி தமிழுக்கு மாற்றப்பட்டுள்ளது.";
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, 'ta-IN');
      setIsTyping(false);
      return;
    }
    if (cleanText.includes('change language to english') || cleanText.includes('english language') || cleanText.includes('इंग्लिश में बदलें')) {
      onChangeLang('en');
      const msg = t('lang_changed_english');
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, 'en-US');
      setIsTyping(false);
      return;
    }

    // 2. Accept Order Commands
    if (cleanText.includes('accept order') || cleanText.includes('approve delivery') || cleanText.includes('ऑर्डर मंजूर') || cleanText.includes('ऑर्डर स्वीकार') || cleanText.includes('ಆರ್ಡರ್ ಒಪ್ಪಿಕೊಳ್ಳಿ') || cleanText.includes('ಆರ್ಡರ್ ಸ್ವೀಕರಿಸಿ')) {
      onAcceptOrder();
      const msg = t('order_accepted_msg');
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, detectedLang);
      setIsTyping(false);
      return;
    }

    // 3. Settings Modals Commands
    if (cleanText.includes('open settings') || cleanText.includes('show settings') || cleanText.includes('सेटिंग खोलें') || cleanText.includes('ಸೆಟ್ಟಿಂಗ್ಸ್ ಓಪನ್')) {
      onOpenSettings();
      const msg = t('settings_opened_msg');
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, detectedLang);
      setIsTyping(false);
      return;
    }
    if (cleanText.includes('close settings') || cleanText.includes('hide settings') || cleanText.includes('सेटिंग बंद करें') || cleanText.includes('ಸೆಟ್ಟಿಂಗ್ಸ್ ಕ್ಲೋಸ್')) {
      onCloseSettings();
      const msg = t('settings_closed_msg');
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, detectedLang);
      setIsTyping(false);
      return;
    }

    // 4. Weather Advisory Commands
    if (cleanText.includes('show weather') || cleanText.includes('open forecast') || cleanText.includes('weather advisory') || cleanText.includes('मौसम दिखाएं') || cleanText.includes('ಹವಾಮಾನ ತೋರಿಸಿ')) {
      onOpenWeather();
      const msg = t('weather_opened_msg');
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, detectedLang);
      setIsTyping(false);
      return;
    }

    // 5. Mandi Price Chart Commands
    if (cleanText.includes('market prices') || cleanText.includes('price trends') || cleanText.includes('बाजार भाव') || cleanText.includes('ಮಾರುಕಟ್ಟೆ ಬೆಲೆ')) {
      onOpenPrices();
      const msg = t('prices_opened_msg');
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, detectedLang);
      setIsTyping(false);
      return;
    }

    // 6. Switching Views Commands
    if (cleanText.includes('switch to buyer') || cleanText.includes('buyer view') || cleanText.includes('खरीदार दृश्य') || cleanText.includes('ಖರೀದಿದಾರರ ನೋಟ')) {
      onSwitchView('buyer');
      const msg = t('switched_to_buyer');
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, selectedLang);
      setIsTyping(false);
      return;
    }
    if (cleanText.includes('switch to farmer') || cleanText.includes('farmer view') || cleanText.includes('किसान दृश्य') || cleanText.includes('ರೈತರ ನೋಟ')) {
      onSwitchView('farmer');
      const msg = t('switched_to_farmer');
      setMessages(prev => [...prev, { id: Math.random().toString(), sender: 'ai', text: msg, timestamp: new Date() }]);
      speak(msg, selectedLang);
      setIsTyping(false);
      return;
    }

    // ==========================================
    // 🌐 STANDARD API OR SIMULATED CHAT ROUTE
    // ==========================================
    try {
      if (settings.chatbotApiUrl) {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json'
        };
        if (settings.chatbotAuthToken) {
          headers['Authorization'] = settings.chatbotAuthToken;
        }

        const isOpenAICompatible = 
          settings.chatbotApiUrl.includes('api.x.ai') || 
          settings.chatbotApiUrl.includes('api.openai.com') ||
          settings.chatbotApiUrl.includes('api.groq.com') ||
          settings.chatbotApiUrl.includes('/v1/chat/completions');

        let requestBody: any = {
          message: textToSend,
          language: detectedLang,
          mode: mode
        };

        if (isOpenAICompatible) {
          let modelName = 'grok-2-1212';
          if (settings.chatbotApiUrl.includes('api.openai.com')) {
            modelName = 'gpt-4o-mini';
          } else if (
            settings.chatbotApiUrl.includes('api.groq.com') || 
            settings.chatbotApiUrl.includes('/api/chat') || 
            (settings.chatbotAuthToken && settings.chatbotAuthToken.includes('gsk_'))
          ) {
            modelName = 'llama-3.3-70b-versatile';
          }
          
          const systemPrompt = mode === 'farmer'
            ? `You are AgroVision AI, an empathetic and highly knowledgeable agricultural consultant. 
Your goal is to help the farmer with crop diseases, sowing times, soil management, local market prices, and weather anomalies.
Keep answers concise, direct, and actionable (maximum 3 sentences). 
CRITICAL: You MUST write your response in the language script specified by the user's input language. 
- If user language is Kannada (kn-IN), respond only in Kannada script.
- If user language is Hindi (hi-IN), respond only in Hindi (Devanagari) script.
- If user language is Telugu (te-IN), respond only in Telugu script.
- If user language is Tamil (ta-IN), respond only in Tamil script.
- If English (en-US) or any other, respond in English.`
            : `You are the AgroVision Procurement Assistant. 
Your goal is to assist B2B wholesale buyers with finding crop listings, comparing Mandi prices, estimating shipping logistics, verifying organic certificates, and checking GST invoices.
Keep answers professional, analytical, and short.
CRITICAL: You MUST write your response in the language script specified by the user's input language.
- If user language is Kannada, Hindi, Telugu, or Tamil, respond in that respective script.
- Otherwise, respond in English.`;

          const apiMessages = [
            { role: 'system', content: systemPrompt },
            ...messages.slice(-6).map(m => ({
              role: m.sender === 'user' ? 'user' : 'assistant',
              content: m.text
            })),
            { role: 'user', content: textToSend }
          ];

          requestBody = {
            model: modelName,
            messages: apiMessages,
            temperature: 0.7
          };
        }

        const response = await fetch(settings.chatbotApiUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(requestBody)
        });

        if (response.ok) {
          const data = await response.json();
          let replyText = '';
          if (isOpenAICompatible) {
            replyText = data.choices?.[0]?.message?.content || "Received empty choices from completions API.";
          } else {
            replyText = data.reply || data.text || data.message || "Received empty reply from API.";
          }
          
          const replyMsg: ChatMessage = {
            id: Math.random().toString(),
            sender: 'ai',
            text: replyText,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, replyMsg]);
          speak(replyText, detectedLang);
        } else {
          throw new Error('API Request Failed');
        }
      } else {
        await new Promise(resolve => setTimeout(resolve, 800));
        const { reply, replyLang } = getSimulatedResponse(textToSend, detectedLang);
        
        const replyMsg: ChatMessage = {
          id: Math.random().toString(),
          sender: 'ai',
          text: reply,
          language: replyLang,
          timestamp: new Date()
        };
        
        setMessages(prev => [...prev, replyMsg]);
        speak(reply, replyLang);
      }
    } catch (e) {
      console.error(e);
      const errorMsg: ChatMessage = {
        id: Math.random().toString(),
        sender: 'ai',
        text: t('ai_error_msg'),
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] bg-white shadow-2xl flex flex-col border-l border-emerald-100/50 animate-slideLeft">
      {/* Header */}
      <div className="p-6 border-b border-emerald-100/30 flex items-center justify-between bg-[#1A2E23] text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-yellow-300">
            <Sparkles className="w-5 h-5 fill-current animate-pulse" />
          </div>
          <div>
            <h3 className="font-bold text-lg">
              {mode === 'farmer' ? t('agrovision_assistant') : t('procurement_bot')}
            </h3>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400">
                {settings.chatbotApiUrl ? t('connected_api') : t('simulated_ai_mode')}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setIsMuted(!isMuted)}
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors"
            title={isMuted ? t('unmute_assistant') : t('mute_assistant')}
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
          <button 
            onClick={onClose}
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Language Selector Bar */}
      <div className="px-6 py-3 bg-amber-50/50 border-b border-amber-100/50 flex items-center justify-between">
        <span className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
          <Languages className="w-3.5 h-3.5" />
          {t('choose_voice_lang')}
        </span>
        <select 
          value={selectedLang}
          onChange={(e) => {
            const val = e.target.value;
            setSelectedLang(val);
            const matched = SUPPORTED_LANGUAGES.find(l => l.code === val);
            if (matched) {
              onChangeLang(matched.value as SupportedLang);
            }
          }}
          className="text-xs font-bold bg-white border border-amber-100 rounded-lg px-2.5 py-1.5 outline-none text-stone-700 cursor-pointer focus:border-[#10B981]"
        >
          {SUPPORTED_LANGUAGES.map(langOpt => (
            <option key={langOpt.code} value={langOpt.code}>
              {langOpt.native} ({langOpt.name})
            </option>
          ))}
        </select>
      </div>

      {/* Messages View */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#FFFDF9]">
        {messages.map((msg) => (
          <div 
            key={msg.id} 
            className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-[85%] rounded-3xl px-5 py-4 shadow-sm ${
              msg.sender === 'user' 
                ? 'bg-gradient-to-r from-[#10B981] to-[#059669] text-white rounded-br-none'
                : 'bg-white border border-emerald-100/50 text-stone-800 rounded-bl-none'
            }`}>
              {msg.sender === 'ai' && (
                <div className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1 flex items-center justify-between">
                  <span>{t('app_title')} AI</span>
                  {msg.language && (
                    <span className="text-[9px] bg-emerald-50 px-1.5 py-0.5 rounded text-stone-500 font-bold border border-emerald-100">
                      {SUPPORTED_LANGUAGES.find(l => l.code.startsWith(msg.language!.split('-')[0]))?.native}
                    </span>
                  )}
                </div>
              )}
              <p className="text-sm font-medium leading-relaxed whitespace-pre-line">{msg.text}</p>
              <span className="text-[9px] opacity-40 block text-right mt-1.5 font-bold">
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-white border border-emerald-100/50 rounded-3xl px-5 py-4 rounded-bl-none shadow-sm flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce"></span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.4s]"></span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Footer Voice/Text Input */}
      <div className="p-4 border-t border-emerald-100/30 bg-white space-y-4">
        {isListening ? (
          <div className="flex flex-col items-center justify-center py-4 space-y-3 bg-emerald-50/50 border border-emerald-100 rounded-3xl animate-pulse">
            {/* Pulsing Soundwaves */}
            <div className="flex items-end gap-1 h-8">
              <div className="sound-bar animate-soundwave-1"></div>
              <div className="sound-bar animate-soundwave-2"></div>
              <div className="sound-bar animate-soundwave-3"></div>
              <div className="sound-bar animate-soundwave-4"></div>
              <div className="sound-bar animate-soundwave-2"></div>
              <div className="sound-bar animate-soundwave-1"></div>
            </div>
            <p className="text-xs font-bold text-emerald-800 tracking-wider animate-pulse">
              {t('listening_in').replace('{lang}', SUPPORTED_LANGUAGES.find(l => l.code === selectedLang)?.native || '')}
            </p>
            <button 
              onClick={() => {
                if (recognitionRef.current) recognitionRef.current.stop();
              }}
              className="bg-red-500 hover:bg-red-600 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all"
            >
              {t('tap_to_stop')}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {/* Big Mic Button for Voice Assistant */}
            <button 
              onClick={startSpeechRecognition}
              className="w-14 h-14 bg-gradient-to-br from-[#10B981] to-[#059669] hover:scale-105 active:scale-95 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/20 transition-all group shrink-0 relative"
              title="Speak to Assistant"
            >
              <Mic className="w-6 h-6 animate-pulse" />
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full bg-stone-900 text-white text-[9px] px-2 py-1 rounded font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                {t('tap_to_speak')}
              </span>
            </button>

            {/* Text Input Field */}
            <div className="flex-1 flex items-center border border-emerald-100 rounded-2xl bg-stone-50 px-4 py-3 group hover:border-[#10B981] transition-all">
              <input 
                type="text" 
                placeholder={SUPPORTED_LANGUAGES.find(l => l.code === selectedLang)?.placeholder}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSend();
                }}
                className="bg-transparent w-full outline-none text-stone-700 font-medium text-sm"
              />
              <button 
                onClick={() => handleSend()}
                disabled={!inputText.trim()}
                className={`p-1.5 rounded-lg transition-colors ${
                  inputText.trim() 
                    ? 'text-[#10B981] hover:bg-emerald-50' 
                    : 'text-stone-300'
                }`}
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        <div className="text-center">
          <p className="text-[10px] text-stone-400 font-medium flex items-center justify-center gap-1">
            <HelpCircle className="w-3 h-3 text-stone-300" />
            {t('voice_commands_help')}
          </p>
        </div>
      </div>
    </div>
  );
}
