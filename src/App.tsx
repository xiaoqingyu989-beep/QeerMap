import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap, ZoomControl } from 'react-leaflet';
import L from 'leaflet';
import { auth, db, OperationType, handleFirestoreError, collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, signInWithPopup, googleProvider, where, doc, getDoc, updateDoc, increment, isDemoMode, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from './firebase';
import { ORIENTATIONS, REGIONS, MAP_PROVIDERS } from './constants';
import { Story, Orientation, Conversation, Message } from './types';
import { Language, translations } from './i18n';
import { translateText } from './services/ai';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Heart, MessageCircle, Send, MapPin, Filter, User, LogIn, MessageSquare, ShieldCheck, Lock, MousePointer2, Info, Check, X, Shield, Globe, Maximize2, Minimize2 } from 'lucide-react';
import { Toaster, toast } from 'sonner';

const ADMIN_EMAIL = 'xiaoqingyu989@gmail.com';

// Fix Leaflet icon issue
const ThemeIcon = L.divIcon({
  html: `<div class="relative group animate-in fade-in duration-700">
    <div class="absolute inset-0 bg-primary/20 blur-lg rounded-full group-hover:bg-primary/40 transition-all duration-500 scale-150"></div>
    <div class="relative drop-shadow-sm text-primary flex items-center justify-center">
      <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="currentColor" stroke="white" stroke-width="1.5">
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
        <circle cx="12" cy="10" r="2" fill="white" />
      </svg>
    </div>
  </div>`,
  className: 'bg-transparent border-none',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

function ChangeView({ region }: { region: typeof REGIONS[0] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(region.center, region.zoom, { animate: true });
  }, [region.name, map]);
  return null;
}

function MapEvents({ 
  mapMode, 
  user, 
  setNewStoryPos, 
  setIsAddingStory,
  language
}: { 
  mapMode: 'pan' | 'pin', 
  user: any, 
  setNewStoryPos: (pos: [number, number]) => void, 
  setIsAddingStory: (val: boolean) => void,
  language: Language
}) {
  const t = translations[language];
  useMapEvents({
    click(e) {
      if (mapMode !== 'pin') return;
      if (!user) {
        toast.error(t.pleaseLogin);
        return;
      }
      setNewStoryPos([e.latlng.lat, e.latlng.lng]);
      setIsAddingStory(true);
    }
  });
  return null;
}

function StoryCard({ story, language, startConversation }: { story: Story, language: Language, startConversation: (id: string) => void }) {
  const [translatedContent, setTranslatedContent] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const t = translations[language];

  const handleTranslate = async () => {
    if (translatedContent) {
      setTranslatedContent(null);
      return;
    }
    setIsTranslating(true);
    try {
      const result = await translateText(story.content, language);
      setTranslatedContent(result);
    } catch (error) {
      toast.error(t.failedTranslate);
    } finally {
      setIsTranslating(false);
    }
  };

  return (
    <Card className={`w-[280px] ${isExpanded ? 'min-h-[157.5px]' : 'aspect-video'} neo-border shadow-ambient rounded-2xl bg-card/60 neo-blur overflow-hidden transition-all duration-500 hover:shadow-neo-lg select-none flex flex-col justify-between`}>
      <CardHeader className="p-4 pb-2">
        <div className="flex items-center justify-between mb-2">
          <Badge variant="secondary" className="font-sans font-semibold bg-primary/5 text-primary border-primary/10 text-[8px] uppercase tracking-[0.1em] px-2 py-0 rounded-full">
            {story.orientation}
          </Badge>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1 rounded-md hover:bg-primary/10 text-primary transition-colors cursor-pointer"
              title={isExpanded ? "Collapse" : "Expand"}
            >
              {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            </button>
            <div className="w-1 h-1 rounded-full bg-primary/30" />
          </div>
        </div>
        <CardTitle className={`font-sans text-[10px] font-medium leading-[1.5] tracking-tight text-foreground/90 antialiased ${isExpanded ? '' : 'line-clamp-4'}`}>
          "{translatedContent || story.content}"
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0 mt-auto space-y-3">
        <div className="flex items-center justify-between text-muted-foreground/60 text-[8px] font-sans font-bold tracking-[0.1em] uppercase">
          <div className="flex items-center gap-4">
            <button className="flex items-center gap-1.5 hover:text-primary transition-all duration-300 transform hover:scale-105">
              <Heart className="w-3 h-3 fill-current opacity-40 hover:opacity-100" /> 
              <span className="font-mono">{story.likesCount}</span>
            </button>
            <button className="flex items-center gap-1.5 hover:text-primary transition-all duration-300 transform hover:scale-105">
              <MessageCircle className="w-3 h-3 opacity-40 hover:opacity-100" /> 
              <span className="font-mono">{story.commentsCount}</span>
            </button>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-5 text-[8px] uppercase tracking-[0.1em] font-bold hover:bg-primary/5 transition-colors p-0 px-1"
            onClick={() => startConversation(story.authorId)}
          >
            {t.message}
          </Button>
        </div>

        <Button 
          variant="outline" 
          size="sm" 
          className="w-full h-7 text-[9px] uppercase tracking-[0.05em] font-semibold border-border/40 hover:bg-muted/50 rounded-lg py-0"
          onClick={handleTranslate}
          disabled={isTranslating}
        >
          <Send className="w-2.5 h-2.5 opacity-50 mr-2" />
          {isTranslating ? t.translating : (translatedContent ? t.original : t.translate)}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function App() {
  const [user, setUser] = useState(auth.currentUser);
  const [stories, setStories] = useState<Story[]>([]);
  const [filter, setFilter] = useState<Orientation | 'All'>('All');
  const [selectedRegion, setSelectedRegion] = useState(REGIONS[0]);
  const [mapMode, setMapMode] = useState<'pan' | 'pin'>('pan');
  const [mapProvider, setMapProvider] = useState(MAP_PROVIDERS[0]);
  const [language, setLanguage] = useState<Language>('en');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const isAdmin = user?.email === ADMIN_EMAIL;
  
  const t = translations[language];
  
  // Modals
  const [isAddingStory, setIsAddingStory] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isModerationOpen, setIsModerationOpen] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isWelcomeModalOpen, setIsWelcomeModalOpen] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  
  // Moderation state
  const [pendingStories, setPendingStories] = useState<Story[]>([]);
  
  // Story Form
  const [newStoryPos, setNewStoryPos] = useState<[number, number] | null>(null);
  const [storyContent, setStoryContent] = useState('');
  const [storyOrientation, setStoryOrientation] = useState<Orientation>('Queer');

  // Chat State
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const sendWelcomeMessage = async () => {
      if (!user || !db) return;
      
      // Use unique key for the red dot test
      if (localStorage.getItem('red_dot_test_sent')) return;
      const botId = 'queermap_bot_system';
      try {
        // Check if conversation already exists in our local state to be safe
        const existing = conversations.find(c => c.participants.includes(botId));
        let convId = existing?.id;

        if (!existing) {
          const docRef = await addDoc(collection(db, 'conversations'), {
            participants: [user.uid, botId],
            lastMessageAt: serverTimestamp(),
            messageCount: 0,
            unreadCount: { [user.uid]: 0, [botId]: 0 },
            revealed: { [user.uid]: true, [botId]: true }
          });
          convId = docRef.id;
        }

        if (convId) {
          await addDoc(collection(db, `conversations/${convId}/messages`), {
            conversationId: convId,
            senderId: botId,
            content: "Hello! Welcome to QueerMap. I noticed you've successfully updated the notification system. This is a test message to verify the unread markers! 🏳️‍🌈",
            createdAt: serverTimestamp()
          });

          await updateDoc(doc(db, 'conversations', convId), {
            lastMessageAt: serverTimestamp(),
            messageCount: increment(1),
            [`unreadCount.${user.uid}`]: increment(1)
          });
          
          localStorage.setItem('red_dot_test_sent', 'true');
        }
      } catch (error) {
        console.error('Failed to send welcome message:', error);
      }
    };

    sendWelcomeMessage();
  }, [user, db, conversations.length]);

  // Seed Data (One-time)
  useEffect(() => {
    const seedData = async () => {
      const hasSeeded = localStorage.getItem('queermap_seeded_v5');
      if (hasSeeded) return;

      const demoStories = [
        {
          content: "In this park, 5 years ago, I met the first person who made me feel like I didn't have to hide. We watched the sunset and for the first time, the world felt like it belonged to us too.",
          orientation: 'Queer',
          lat: 51.5073,
          lng: -0.1657, // London
          address: 'Hyde Park, London'
        },
        {
          content: "My parents still think I'm just living with a 'very good friend'. But behind this door, we've built a life full of love and laughter. One day, I hope I can tell them the whole truth.",
          orientation: 'Lesbian',
          lat: 37.7595,
          lng: -122.4271, // SF
          address: 'Dolores Park, San Francisco'
        },
        {
          content: "At this library, I found the book that changed everything. Reading those words was like finding a map to my own heart. I realization hit me: I'm not alone, and I never was.",
          orientation: 'Transgender',
          lat: 40.7532,
          lng: -73.9822, // NYC
          address: 'NY Public Library, New York'
        },
        {
          content: "大家好，我是QueerMap的开发者Albi，在这里每个人都可以畅言，写下自己难忘的故事以及内心深处的秘密，在这里所有留言均为匿名方式，你可以他留言中进行匿名互动与私信。祝大家在QeerMap世界玩的开心，无拘无束地做自己。\n\nHey everyone, I'm Albi, the developer of QueerMap. This is a place where everyone can speak freely and share your unforgettable stories or deepest secrets. All messages here are anonymous, and you can also interact anonymously or send private messages in response to others' posts. Have fun in the QueerMap world, and feel free to be your true self.",
          orientation: 'All',
          lat: 31.2304,
          lng: 121.4737, // Shanghai
          address: 'People\'s Square, Shanghai'
        },
        {
          content: "新宿二丁目的雨夜，我在一家小酒吧第一次鼓起勇气点了一杯酒。老板娘看透了我的不安，温柔地对我说：‘在这里，你就是你。’那一刻，我终于放下了沉重的伪装。",
          orientation: 'Gay',
          lat: 35.6905,
          lng: 139.7070, // Shinjuku, Tokyo
          address: 'Shinjuku Ni-chome, Tokyo'
        },
        {
          content: "Walking through Le Marais, I saw an older couple holding hands. Their silver hair and shared smiles gave me the hope I needed. Age doesn't change love; it only makes it more resilient.",
          orientation: 'Gay',
          lat: 48.8575,
          lng: 2.3584, // Paris
          address: 'Le Marais, Paris'
        },
        {
          content: "Berlin taught me that gender isn't a checkbox, but an ocean. Near the East Side Gallery, I finally felt free to stop explaining and just start living.",
          orientation: 'Non-binary',
          lat: 52.5060,
          lng: 13.4440, // Berlin
          address: 'East Side Gallery, Berlin'
        },
        {
          content: "台北的彩虹地景，是我第一次和同性伴侣公开牵手的地方。周围的喧嚣似乎都消失了，只有掌心的温度是真实的。",
          orientation: 'Lesbian',
          lat: 25.0422,
          lng: 121.5066, // Taipei
          address: 'Ximending, Taipei'
        },
        {
          content: "I remember the coffee shop in Melbourne where I first came out to my best friend. The cup was hot, my hands were shaking, and her 'I know, and I love you' was all I needed.",
          orientation: 'Bisexual',
          lat: -37.8136,
          lng: 144.9631, // Melbourne
          address: 'Degraves St, Melbourne'
        },
        {
          content: "Near the Gateway of India, I met a community that welcomed me without questions. In a world of rigid boxes, they showed me the beauty of the fringe.",
          orientation: 'Queer',
          lat: 18.9219,
          lng: 72.8347, // Mumbai
          address: 'Gateway of India, Mumbai'
        },
        {
          content: "I came to Toronto for the freedom, but I stayed for the community. At Church and Wellesley, I learned that 'home' is a place where you don't have to apologize for existing.",
          orientation: 'Pansexual',
          lat: 43.6660,
          lng: -79.3810, // Toronto
          address: 'Church-Wellesley Village, Toronto'
        },
        {
          content: "At this local library in Cape Town, I found the only queer literature I could get my hands on. Those books were a lifeline in a sea of isolation.",
          orientation: 'Asexual',
          lat: -33.9249,
          lng: 18.4241, // Cape Town
          address: 'City Library, Cape Town'
        },
        {
          content: "Barcelona's Eixample distict welcomed me when my hometown didn't. Under the Mediterranean sun, I finally understood that I deserved to be happy too.",
          orientation: 'Gay',
          lat: 41.3851,
          lng: 2.1734, // Barcelona
          address: 'Eixample, Barcelona'
        },
        {
          content: "In Medellín, I found a chosen family that healed wounds I thought were permanent. We don't share blood, but we share a story of survival.",
          orientation: 'Transgender',
          lat: 6.2442,
          lng: -75.5812, // Medellin
          address: 'Parque Lleras, Medellin'
        },
        {
          content: "Bangkok's neon nights never felt lonely once I found our spot. Here, diversity isn't just accepted—it's the heartbeat of the city.",
          orientation: 'Other',
          lat: 13.7563,
          lng: 100.5018, // Bangkok
          address: 'Silom, Bangkok'
        },
        {
          content: "Amsterdams canals saw me cry, but they also saw me finally stand tall. At the Homomonument, I realized my struggle is part of a much larger legacy.",
          orientation: 'Queer',
          lat: 52.3702,
          lng: 4.8952, // Amsterdam
          address: 'Homomonument, Amsterdam'
        },
        {
          content: "São Paulos Avenida Paulista gave me the strength to come out to my brother. The crowd of millions made our private conversation feel protected.",
          orientation: 'Bisexual',
          lat: -23.5505,
          lng: -46.6333, // Sao Paulo
          address: 'Av. Paulista, Sao Paulo'
        },
        {
          content: "In Reykjavik, I saw that a small country can have a massive heart. I've never felt safer being exactly who I am.",
          orientation: 'All',
          lat: 64.1265,
          lng: -21.8174, // Reykjavik
          address: 'Hallgrímskirkja, Reykjavik'
        },
        {
          content: "香港的登輝臺，是我和初戀常常散步的地方。儘管現在城中已經物是人非，但那些回憶依然藏在每一塊磚瓦之間。",
          orientation: 'Gay',
          lat: 22.2855,
          lng: 114.1577, // Hong Kong
          address: 'Central, Hong Kong'
        },
        {
          content: "In Seoul, behind the quiet alleys of Itaewon, I found a hidden world where we could dance until dawn. For those few hours, the outside world couldn't reach us.",
          orientation: 'Queer',
          lat: 37.5665,
          lng: 126.9780, // Seoul
          address: 'Itaewon, Seoul'
        },
        {
          content: "Mexico Citys Chapultepec Park was where I first said 'I am a woman' out loud. The trees didn't move, the birds didn't stop singing, and the world didn't end. It was just the beginning.",
          orientation: 'Transgender',
          lat: 19.4326,
          lng: -99.1332, // Mexico City
          address: 'Chapultepec, Mexico City'
        },
        {
          content: "Copenhagen taught me that love is the most natural thing in the world. Walking across the harbor bridge, I felt the lightness of being seen.",
          orientation: 'Lesbian',
          lat: 55.6761,
          lng: 12.5683, // Copenhagen
          address: 'Nyhavn, Copenhagen'
        },
        {
          content: "In Singapore, we found our community in quiet rooftop bars and private group chats. Resistance is found in the joy we share behind closed doors.",
          orientation: 'Queer',
          lat: 1.3521,
          lng: 103.8198, // Singapore
          address: 'Neil Road, Singapore'
        },
        {
          content: "Vienna's opera nights and coffee houses felt different once I had someone who understood my silence. It's the quiet moments that changed my life.",
          orientation: 'Asexual',
          lat: 48.2082,
          lng: 16.3738, // Vienna
          address: 'State Opera, Vienna'
        }
      ];

      try {
        for (const s of demoStories) {
          await addDoc(collection(db, 'stories'), {
            content: s.content,
            orientation: s.orientation,
            authorId: 'system_seed',
            location: { lat: s.lat, lng: s.lng, address: s.address },
            likesCount: Math.floor(Math.random() * 20),
            commentsCount: 0,
            status: 'approved', // Auto-approve seed data
            createdAt: serverTimestamp(),
          });
        }
        localStorage.setItem('queermap_seeded_v5', 'true');
        console.log('Seed stories created successfully');
      } catch (error) {
        console.error('Seeding failed:', error);
      }
    };

    if (db) seedData();
  }, []);

  // Sync Approved & User's Own Stories
  useEffect(() => {
    if (!db) return;

    const unsubscribes: (() => void)[] = [];

    if (isAdmin) {
      // 1. Admin view: See EVERYTHING
      const qAdmin = query(collection(db, 'stories'), orderBy('createdAt', 'desc'));
      unsubscribes.push(onSnapshot(qAdmin, (snap) => {
        const docs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Story));
        setStories(docs);
      }, (err) => {
        console.error("Admin sync failed", err);
        handleFirestoreError(err, OperationType.LIST, 'stories/admin');
      }));
    } else {
      // 2. Regular User view: Merge Approved + Own
      const handleMerge = (newDocs: Story[]) => {
        setStories(prev => {
          const map = new Map(prev.map(s => [s.id, s]));
          newDocs.forEach(s => map.set(s.id, s));
          return Array.from(map.values());
        });
      };

      // Query for Approved Only
      const qApproved = query(
        collection(db, 'stories'), 
        where('status', '==', 'approved')
      );
      unsubscribes.push(onSnapshot(qApproved, (snap) => {
        handleMerge(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Story)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'stories/approved')));
      
      // Query for Own Stories (if logged in)
      if (user?.uid) {
        const qOwn = query(
          collection(db, 'stories'),
          where('authorId', '==', user.uid)
        );
        unsubscribes.push(onSnapshot(qOwn, (snap) => {
          handleMerge(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Story)));
        }, (error) => handleFirestoreError(error, OperationType.LIST, 'stories/own')));
      }
    }

    return () => unsubscribes.forEach(unsub => unsub());
  }, [user?.uid, isAdmin, db]);

  // Sync Pending Stories (Admin Only)
  useEffect(() => {
    if (!isAdmin) {
      setPendingStories([]);
      return;
    }
    const q = query(
      collection(db, 'stories'), 
      where('status', '==', 'pending'),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Story));
      setPendingStories(docs);
    });
    return () => unsubscribe();
  }, [isAdmin]);

  // Sync Conversations
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'conversations'), where('participants', 'array-contains', user.uid), orderBy('lastMessageAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Conversation));
      setConversations(docs);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!activeConv || !user) return;
    
    // Clear unread count when opening
    if ((activeConv.unreadCount?.[user.uid] || 0) > 0) {
      updateDoc(doc(db, 'conversations', activeConv.id), {
        [`unreadCount.${user.uid}`]: 0
      });
    }

    const q = query(collection(db, `conversations/${activeConv.id}/messages`), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      setMessages(docs);
    });
    return () => unsubscribe();
  }, [activeConv]);

  const handleLogin = async () => {
    setIsAuthModalOpen(true);
  };

  const handleGoogleLogin = async () => {
    if (isAuthenticating) return;
    setIsAuthenticating(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setIsAuthModalOpen(false);
      toast.success('Logged in with Google');
    } catch (error: any) {
      console.error('Google login error:', error);
      if (error?.code !== 'auth/cancelled-popup-request') {
        toast.error('Google login failed');
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAuthenticating) return;
    
    if (!email.includes('@')) {
      toast.error(t.invalidEmail);
      return;
    }
    if (password.length < 6) {
      toast.error(t.passwordTooShort);
      return;
    }

    setIsAuthenticating(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
        toast.success('Logged in successfully');
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, {
          displayName: displayName || email.split('@')[0]
        });
        toast.success('Account created successfully');
      }
      setIsAuthModalOpen(false);
      setEmail('');
      setPassword('');
      setDisplayName('');
    } catch (error: any) {
      console.error('Auth error:', error);
      toast.error(error.message || 'Authentication failed');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await auth.signOut();
      toast.success('Logged out');
    } catch (error) {
      toast.error('Failed to log out');
    }
  };

  const submitStory = async () => {
    if (!user || !newStoryPos || !storyContent) return;
    try {
      await addDoc(collection(db, 'stories'), {
        content: storyContent,
        orientation: storyOrientation,
        authorId: user.uid,
        location: { lat: newStoryPos[0], lng: newStoryPos[1] },
        likesCount: 0,
        commentsCount: 0,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setIsAddingStory(false);
      setNewStoryPos(null);
      setStoryContent('');
      toast.success('Story shared anonymously!');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'stories');
    }
  };

  const startConversation = async (targetAuthorId: string) => {
    if (!user) return toast.error('Login to message');
    if (user.uid === targetAuthorId) return toast.error('You cannot message yourself');

    // Check if exists
    const existing = conversations.find(c => c.participants.includes(targetAuthorId));
    if (existing) {
      setActiveConv(existing);
      setIsChatOpen(true);
      return;
    }

    try {
      const docRef = await addDoc(collection(db, 'conversations'), {
        participants: [user.uid, targetAuthorId],
        lastMessageAt: serverTimestamp(),
        messageCount: 0,
        unreadCount: { [user.uid]: 0, [targetAuthorId]: 0 },
        revealed: { [user.uid]: false, [targetAuthorId]: false }
      });
      setIsChatOpen(true);
    } catch (error) {
      toast.error('Failed to start chat');
    }
  };

  const sendMessage = async () => {
    if (!activeConv || !newMessage.trim() || !user) return;
    const content = newMessage.trim();
    setNewMessage('');
    try {
      await addDoc(collection(db, `conversations/${activeConv.id}/messages`), {
        conversationId: activeConv.id,
        senderId: user.uid,
        content,
        createdAt: serverTimestamp()
      });
      const recipientId = activeConv.participants.find(p => p !== user.uid)!;
      await updateDoc(doc(db, 'conversations', activeConv.id), {
        lastMessageAt: serverTimestamp(),
        messageCount: increment(1),
        [`unreadCount.${recipientId}`]: increment(1)
      });
    } catch (error) {
      toast.error('Message failed');
    }
  };

  const toggleReveal = async () => {
    if (!activeConv || !user) return;
    const isRevealed = activeConv.revealed[user.uid];
    try {
      await updateDoc(doc(db, 'conversations', activeConv.id), {
        [`revealed.${user.uid}`]: !isRevealed
      });
      toast.success(!isRevealed ? 'Profile revealed' : 'Profile hidden');
    } catch (error) {
      toast.error('Failed to update reveal status');
    }
  };

  const moderateStory = async (storyId: string, status: 'approved' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'stories', storyId), { status });
      toast.success(status === 'approved' ? t.approvedSuccessfully : t.rejectedSuccessfully);
    } catch (error) {
      toast.error('Moderation failed');
    }
  };

  const filteredStories = filter === 'All' ? stories : stories.filter(s => s.orientation === filter);

  if (!isAuthReady) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-muted-foreground animate-pulse">Initializing QueerMap...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background font-sans overflow-hidden">
      <Toaster position="top-center" />
      {/* Header */}
      <header className="flex items-center justify-between px-6 md:px-12 py-7 border-b border-border/20 bg-background/40 backdrop-blur-2xl z-50 transition-all duration-500">
        <div className="flex items-center gap-6 md:gap-8">
          <div className="w-12 h-12 bg-primary text-primary-foreground rounded-2xl flex items-center justify-center shadow-ambient transform transition-transform hover:scale-105 duration-500">
            <MapPin className="w-6 h-6 fill-current animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight leading-none antialiased text-black">
              {t.appName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-6 md:gap-8 transition-all">
          <div className="flex items-center space-x-1 p-1 bg-muted/10 rounded-2xl neo-border transition-all hover:bg-muted/20">
            <Select value={language} onValueChange={(val) => setLanguage(val as Language)}>
              <SelectTrigger className="w-[110px] border-none shadow-none h-10 text-sm focus:ring-0">
                <Globe className="w-4 h-4 mr-2 opacity-50" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="neo-border shadow-ambient neo-blur rounded-2xl">
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="zh">中文</SelectItem>
                <SelectItem value="es">Español</SelectItem>
                <SelectItem value="fr">Français</SelectItem>
                <SelectItem value="jp">日本語</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Select value={mapProvider.id} onValueChange={(val) => setMapProvider(MAP_PROVIDERS.find(p => p.id === val)!)}>
            <SelectTrigger className="w-[110px] md:w-[140px]">
              <MapPin className="w-4 h-4 mr-1 md:mr-2 opacity-50" />
              <SelectValue placeholder={t.mapStyle} />
            </SelectTrigger>
            <SelectContent>
              {MAP_PROVIDERS.map(p => <SelectItem key={p.id} value={p.id}>{p.id === 'pink-aesthetic' ? t.pink : t.standard}</SelectItem>)}
            </SelectContent>
          </Select>

          <div className="hidden sm:block">
            <Select value={selectedRegion.name} onValueChange={(val) => setSelectedRegion(REGIONS.find(r => r.name === val)!)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select Region" />
              </SelectTrigger>
              <SelectContent>
                {REGIONS.map(r => <SelectItem key={r.name} value={r.name}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="hidden sm:block">
            <Select value={filter} onValueChange={(val) => setFilter(val as any)}>
              <SelectTrigger className="w-[120px] md:w-[150px]">
                <Filter className="w-4 h-4 mr-1 md:mr-2 opacity-50" />
                <SelectValue placeholder="Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">{t.filterAll}</SelectItem>
                {ORIENTATIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </header>

      {/* Main Map */}
      <main className={`flex-1 relative z-0 ${mapProvider.id === 'pink-aesthetic' ? 'pink-map' : ''}`}>
        {/* Auth Module - Top Right Overlay */}
        <div className="absolute top-6 right-6 z-[1000]">
          {user ? (
            <Card className="p-1 px-1.5 flex items-center shadow-ambient neo-border bg-background/80 neo-blur rounded-xl transition-all hover:shadow-neo-lg group/auth">
              <div className="flex items-center h-8 px-1 group/user">
                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center transition-all group-hover/user:scale-105 shadow-sm border border-primary/20 relative">
                  <User className="w-4 h-4" />
                  {(pendingStories.length > 0 || conversations.some(c => (c.unreadCount?.[user?.uid || ''] || 0) > 0)) && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-background animate-bounce shadow-[0_0_10px_rgba(244,63,94,0.6)]" />
                  )}
                </div>
                
                {/* Hidden content that reveals on hover of the entire card */}
                <div className="flex items-center gap-1.5 max-w-0 opacity-0 overflow-hidden transition-all duration-500 group-hover/auth:max-w-[400px] group-hover/auth:opacity-100 group-hover/auth:ml-3">
                  <div className="flex items-center gap-1 border-r border-border/40 pr-2">
                    {isAdmin && (
                      <Button variant="ghost" size="icon" onClick={() => setIsModerationOpen(true)} className="relative w-8 h-8 rounded-lg hover:bg-primary/10 hover:text-primary transition-colors text-amber-500" title={t.moderation}>
                        <Shield className="w-4 h-4" />
                        {pendingStories.length > 0 && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-amber-500 rounded-full border border-background" />
                        )}
                      </Button>
                    )}
                    <Button onClick={() => setIsChatOpen(true)} variant="ghost" size="icon" className="relative w-8 h-8 rounded-lg hover:bg-primary/10 hover:text-primary transition-colors" title={t.conversations}>
                      <MessageSquare className="w-4 h-4 text-foreground/70 group-hover:text-primary" />
                      {conversations.some(c => (c.unreadCount?.[user?.uid || ''] || 0) > 0) && (
                        <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full border-2 border-background shadow-[0_0_8px_rgba(244,63,94,0.4)]" />
                      )}
                    </Button>
                  </div>
                  
                  <div className="flex items-center gap-2 pl-1 pr-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-foreground/80 whitespace-nowrap">{user.displayName || 'Guest'}</span>
                    <span className="w-1 h-1 rounded-full bg-border/60" />
                    <button 
                      onClick={handleSignOut}
                      className="text-[9px] text-primary/70 font-bold uppercase tracking-widest whitespace-nowrap hover:text-primary transition-colors cursor-pointer"
                    >
                      {t.logout}
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Button 
              onClick={handleLogin} 
              disabled={isAuthenticating}
              className="px-4 h-10 shadow-ambient rounded-xl gap-2 transition-all transform hover:scale-105 active:scale-95 bg-primary text-primary-foreground font-bold uppercase tracking-wider text-[10px] border-none"
            >
              <LogIn className="w-4 h-4" /> 
              {isAuthenticating ? '...' : t.login}
            </Button>
          )}
        </div>

        {/* Map Mode Toggle - Top Left Overlay */}
        <div className="absolute top-6 left-6 z-[1000] flex items-center gap-2">
          <Card className="p-1 flex items-center gap-1 shadow-ambient neo-border bg-background/80 neo-blur rounded-xl transition-all hover:shadow-neo-lg">
            <Button 
              variant={mapMode === 'pan' ? 'default' : 'ghost'} 
              size="icon" 
              onClick={() => setMapMode('pan')}
              className={`w-9 h-9 rounded-lg transition-all ${mapMode === 'pan' ? 'shadow-sm bg-primary text-primary-foreground' : 'hover:bg-primary/5 text-muted-foreground'}`}
              title={t.panMode}
            >
              <MousePointer2 className="w-4 h-4" />
            </Button>
            <Button 
              variant={mapMode === 'pin' ? 'default' : 'ghost'} 
              size="icon" 
              onClick={() => setMapMode('pin')}
              className={`w-9 h-9 rounded-lg transition-all ${mapMode === 'pin' ? 'shadow-sm bg-primary text-primary-foreground' : 'hover:bg-primary/5 text-muted-foreground'}`}
              title={t.pinMode}
            >
              <MapPin className="w-4 h-4" />
            </Button>
          </Card>
        </div>

        <MapContainer 
          center={selectedRegion.center} 
          zoom={selectedRegion.zoom} 
          className="w-full h-full"
          zoomControl={false}
          preferCanvas={true}
        >
          <ChangeView region={selectedRegion} />
          <ZoomControl position="bottomright" />
          <TileLayer
            url={mapProvider.url}
            subdomains={mapProvider.subdomains}
            attribution={mapProvider.attribution}
            hl={language === 'jp' ? 'ja' : (language === 'zh' ? 'zh-CN' : language)}
            keepBuffer={2}
            updateWhenIdle={true}
            updateWhenZooming={false}
            className="map-tiles"
          />
          <MapEvents 
            mapMode={mapMode} 
            user={user} 
            setNewStoryPos={setNewStoryPos} 
            setIsAddingStory={setIsAddingStory} 
            language={language}
          />
          {filteredStories.map((story) => (
            <Marker 
              key={story.id} 
              position={[story.location.lat, story.location.lng]}
              icon={ThemeIcon}
            >
              <Popup>
                <StoryCard story={story} language={language} startConversation={startConversation} />
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Floating Instructions */}
        <div className="absolute bottom-8 left-8 z-[1000] neo-blur p-5 rounded-3xl shadow-neo-lg neo-border max-w-xs transition-all animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5 text-primary">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
              <Info className="w-4 h-4" />
            </div>
            <span className="text-[10px] uppercase font-bold tracking-widest leading-none">{mapMode === 'pan' ? t.panMode : t.pinMode}</span>
          </div>
          <p className="text-[13px] text-muted-foreground/90 leading-relaxed font-medium">
            {mapMode === 'pan' ? t.panHint : t.pinHint}
          </p>
        </div>
      </main>

      {/* Welcome Modal from Albi */}
      <Dialog open={isWelcomeModalOpen} onOpenChange={setIsWelcomeModalOpen}>
        <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden neo-blur bg-background/95 neo-border rounded-[2.5rem] z-[99999]">
          <div className="relative">
            <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-primary/10 to-transparent pointer-events-none" />
            <div className="px-8 pb-10 pt-12 space-y-8 relative">
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="w-20 h-20 rounded-[2rem] bg-primary/10 text-primary flex items-center justify-center shadow-ambient transform -rotate-6">
                  <User className="w-10 h-10" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-2xl font-black tracking-tight text-primary">Message from Albi</h2>
                  <p className="text-[10px] uppercase font-bold tracking-[0.3em] text-muted-foreground opacity-60">Developer of QueerMap</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="p-6 rounded-3xl bg-muted/20 neo-border leading-relaxed text-[13px] text-foreground/90 font-medium whitespace-pre-wrap font-sans">
                  <span className="block mb-4 text-primary italic">"大家好，我是QueerMap的开发者Albi，在这里每个人都可以畅所欲言，写下自己难忘的故事以及内心深处的秘密，在这里所有留言均为匿名方式，你也可以在他人留言中进行匿名互动与私信。祝大家在QeerMap世界玩的开心，无拘无束地做自己。"</span>
                  <Separator className="my-4 opacity-50" />
                  <span className="block text-muted-foreground">"Hey everyone, I'm Albi, the developer of QueerMap. This is a place where everyone can speak freely and share your unforgettable stories or deepest secrets. All messages here are anonymous, and you can also interact anonymously or send private messages in response to others' posts. Have fun in the QueerMap world, and feel free to be your true self."</span>
                </div>

                <Button 
                  onClick={() => setIsWelcomeModalOpen(false)}
                  className="w-full h-14 rounded-2xl font-black uppercase tracking-[0.2em] text-[12px] shadow-ambient hover:scale-[1.02] active:scale-95 transition-all bg-primary text-primary-foreground border-none"
                >
                  Enter QueerMap
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Auth Modal */}
      <Dialog open={isAuthModalOpen} onOpenChange={setIsAuthModalOpen}>
        <DialogContent className="sm:max-w-[400px] p-0 overflow-hidden neo-blur bg-background/95 neo-border rounded-3xl z-[9999]">
          <div className="p-8 space-y-6">
            <div className="space-y-2 text-center">
              <h2 className="text-2xl font-extrabold tracking-tight">{authMode === 'login' ? t.loginWithEmail : t.register}</h2>
              <p className="text-muted-foreground text-sm font-medium">
                {authMode === 'login' ? t.pleaseLogin : t.signUp}
              </p>
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-4">
              {authMode === 'register' && (
                <div className="space-y-1.5 focus-within:text-primary transition-colors">
                  <label className="text-[10px] font-bold uppercase tracking-widest ml-1">{t.anonymous} Name</label>
                  <Input 
                    placeholder="Nickname" 
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="h-12 bg-muted/20 border-border/40 rounded-2xl focus:ring-primary focus:border-primary"
                  />
                </div>
              )}
              <div className="space-y-1.5 focus-within:text-primary transition-colors">
                <label className="text-[10px] font-bold uppercase tracking-widest ml-1">{t.email}</label>
                <Input 
                  type="email" 
                  placeholder="user@example.com" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 bg-muted/20 border-border/40 rounded-2xl focus:ring-primary focus:border-primary"
                  required
                />
              </div>
              <div className="space-y-1.5 focus-within:text-primary transition-colors">
                <label className="text-[10px] font-bold uppercase tracking-widest ml-1">{t.password}</label>
                <Input 
                  type="password" 
                  placeholder="••••••••" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 bg-muted/20 border-border/40 rounded-2xl focus:ring-primary focus:border-primary"
                  required
                />
              </div>
              <Button 
                type="submit" 
                className="w-full h-12 rounded-2xl font-bold uppercase tracking-widest text-[11px] shadow-ambient hover:scale-[1.02] active:scale-95 transition-all bg-primary text-primary-foreground"
                disabled={isAuthenticating}
              >
                {isAuthenticating ? '...' : (authMode === 'login' ? t.login : t.register)}
              </Button>
            </form>

            <div className="relative py-2">
              <Separator />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-3 text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest">or</span>
            </div>

            <Button 
              onClick={handleGoogleLogin} 
              variant="outline" 
              className="w-full h-12 rounded-2xl font-bold uppercase tracking-widest text-[11px] border-border/40 bg-transparent hover:bg-muted/10 transition-all gap-3"
              disabled={isAuthenticating}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
              Google
            </Button>

            <div className="text-center pt-2">
              <button 
                onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                className="text-[11px] font-bold text-primary/70 uppercase tracking-widest hover:text-primary transition-colors"
              >
                {authMode === 'login' ? t.noAccount : t.hasAccount} <span className="underline underline-offset-4">{authMode === 'login' ? t.register : t.login}</span>
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Story Dialog */}
      <Dialog open={isAddingStory} onOpenChange={setIsAddingStory}>
        <DialogContent className="sm:max-w-[425px] z-[9999]">
          <DialogHeader>
            <DialogTitle>{t.shareStory}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">{t.selectOrientation}</label>
              <Select value={storyOrientation} onValueChange={(v) => setStoryOrientation(v as Orientation)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORIENTATIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{t.shareStory}</label>
              <Textarea 
                placeholder={t.storyPlaceholder} 
                className="min-h-[150px] resize-none"
                value={storyContent}
                onChange={(e) => setStoryContent(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsAddingStory(false)}>{t.cancel}</Button>
            <Button onClick={submitStory} className="gap-2">
              <Send className="w-4 h-4" /> {t.submit}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Chat Dialog */}
      <Dialog open={isChatOpen} onOpenChange={setIsChatOpen}>
        <DialogContent className="sm:max-w-[600px] h-[80vh] flex flex-col p-0 overflow-hidden z-[9999]">
          <div className="flex h-full">
            {/* Sidebar */}
            <div className="w-1/3 border-r bg-muted/30 flex flex-col">
              <div className="p-4 border-b font-bold text-sm uppercase tracking-widest opacity-50">{t.conversations}</div>
              <ScrollArea className="flex-1">
                {conversations.length === 0 && (
                  <div className="p-8 text-center text-xs text-muted-foreground">{t.noConversations}</div>
                )}
                {conversations.map(c => (
                  <button 
                    key={c.id} 
                    onClick={() => setActiveConv(c)}
                    className={`w-full p-4 text-left border-b hover:bg-muted/50 transition-colors ${activeConv?.id === c.id ? 'bg-muted' : ''}`}
                  >
                    <div className="font-medium text-sm truncate">{t.anonymous}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {c.messageCount} {language === 'zh' ? '条消息' : 'messages'}
                    </div>
                  </button>
                ))}
              </ScrollArea>
            </div>

            {/* Chat Area */}
            <div className="flex-1 flex flex-col">
              {activeConv ? (
                <>
                  <div className="p-4 border-b flex items-center justify-between bg-background/50">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                        <User className="w-4 h-4" />
                      </div>
                      <span className="font-medium text-sm">{t.anonymous}</span>
                    </div>
                    {activeConv.messageCount >= 3 && activeConv.revealed && (
                      <Button 
                        variant={activeConv.revealed[user?.uid || ''] ? "secondary" : "outline"} 
                        size="sm" 
                        className="h-8 gap-2"
                        onClick={toggleReveal}
                      >
                        {activeConv.revealed[user?.uid || ''] ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                        {activeConv.revealed[user?.uid || ''] ? t.identityRevealed : t.revealIdentity}
                      </Button>
                    )}
                  </div>
                  
                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-4">
                      {messages.map((m) => (
                        <div key={m.id} className={`flex ${m.senderId === user?.uid ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${
                            m.senderId === user?.uid 
                              ? 'bg-primary text-primary-foreground rounded-tr-none' 
                              : 'bg-muted rounded-tl-none'
                          }`}>
                            {m.content}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>

                  <div className="p-4 border-t bg-background">
                    <div className="flex gap-2">
                      <Input 
                        placeholder={t.typeMessage} 
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                      />
                      <Button size="icon" onClick={sendMessage}>
                        <Send className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8 text-center">
                  <MessageSquare className="w-12 h-12 mb-4 opacity-20" />
                  <p className="text-sm">{t.noConversations}</p>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* Moderation Dialog */}
      <Dialog open={isModerationOpen} onOpenChange={setIsModerationOpen}>
        <DialogContent className="sm:max-w-[700px] h-[80vh] flex flex-col p-0 overflow-hidden z-[9999]">
          <DialogHeader className="p-6 border-b">
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-amber-500" />
              {t.pendingStories}
              <Badge variant="outline" className="ml-2">{pendingStories.length}</Badge>
            </DialogTitle>
          </DialogHeader>
          
          <ScrollArea className="flex-1 p-6">
            {pendingStories.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <Check className="w-12 h-12 mb-4 opacity-20" />
                <p>{t.noPending}</p>
              </div>
            ) : (
              <div className="space-y-6">
                {pendingStories.map((story) => (
                  <Card key={story.id} className="overflow-hidden border-border/50">
                    <CardHeader className="p-4 bg-muted/30">
                      <div className="flex items-center justify-between">
                        <Badge>{story.orientation}</Badge>
                        <span className="text-[10px] text-muted-foreground uppercase font-mono">
                          {story.createdAt?.toDate?.()?.toLocaleString() || 'Recent'}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4">
                      <p className="text-sm leading-relaxed mb-4">{story.content}</p>
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="h-8 text-destructive border-destructive/20 hover:bg-destructive/10"
                          onClick={() => moderateStory(story.id, 'rejected')}
                        >
                          <X className="w-4 h-4 mr-2" />
                          {t.reject}
                        </Button>
                        <Button 
                          size="sm" 
                          className="h-8 bg-green-600 hover:bg-green-700 text-white"
                          onClick={() => moderateStory(story.id, 'approved')}
                        >
                          <Check className="w-4 h-4 mr-2" />
                          {t.approve}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}
