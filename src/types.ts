export interface Crop {
  id: number;
  name: string;
  image: string;
  quantity: number;
  unit: string;
  price: number;
  priceUnit: string;
}

export interface Product {
  id: number;
  name: string;
  farmer: string;
  distance: number;
  price: number;
  unit: string;
  quantity: string;
  image: string;
  certified: string | null;
}

export interface Order {
  id: string;
  crop: string;
  quantity: string;
  price: number;
  farmer: string;
  buyer: string;
  buyerLocation: string;
  status: 'Awaiting Approval' | 'In Transit' | 'Awaiting Pickup' | 'Rejected' | 'Completed';
  eta: string | null;
  distance: number;
  orderDate: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface AppSettings {
  chatbotApiUrl: string;
  chatbotAuthToken: string;
  weatherApiKey: string;
  farmerLocation: string;
  buyerLocation: string;
  farmerLat?: number;
  farmerLon?: number;
  buyerLat?: number;
  buyerLon?: number;
  farmerName?: string;
  buyerName?: string;
  farmerAvatar?: string;
  buyerAvatar?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  language?: string;
  timestamp: Date;
}
