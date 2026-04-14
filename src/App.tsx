import React, { useState, useEffect, useCallback } from 'react';
import { auth, db, googleProvider } from './firebase';
import { signInWithPopup, signOut } from 'firebase/auth';
import { useAuthState } from 'react-firebase-hooks/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Search, 
  User, 
  Settings, 
  LogOut, 
  Baby, 
  ShieldCheck, 
  Gamepad2, 
  BookOpen, 
  Tv, 
  Globe,
  ArrowRight,
  Sparkles,
  Smile,
  Zap,
  Loader2
} from 'lucide-react';

// --- Types ---
interface UserProfile {
  username: string;
  age: number;
  avatar: string;
  role: 'senior' | 'adult';
  onboarded: boolean;
  uid: string;
}

interface ExternalSite {
  name: string;
  url: string;
  icon?: React.ReactNode;
  description: string;
  color: string;
  tags?: string[];
}

// --- Gemini Setup ---
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// --- Constants ---
const ADULT_AGE_THRESHOLD = 18;

const STATIC_SITES: (ExternalSite & { tags: string[], role: 'senior' | 'adult' | 'both' })[] = [
  // Senior Sites
  { name: 'YouTube Kids', url: 'https://www.youtubekids.com', icon: <Tv />, description: 'Vidéos sécurisées pour enfants', color: 'bg-red-100 text-red-600', tags: ['video', 'film', 'dessin animé', 'youtube'], role: 'senior' },
  { name: 'Scratch', url: 'https://scratch.mit.edu', icon: <Zap />, description: 'Apprends à coder en t\'amusant', color: 'bg-orange-100 text-orange-600', tags: ['code', 'programmation', 'jeu', 'apprendre'], role: 'senior' },
  { name: 'National Geographic Kids', url: 'https://kids.nationalgeographic.com', icon: <Globe />, description: 'Découvre le monde et les animaux', color: 'bg-yellow-100 text-yellow-600', tags: ['animaux', 'science', 'nature', 'monde'], role: 'senior' },
  { name: 'PBS Kids', url: 'https://pbskids.org', icon: <Gamepad2 />, description: 'Jeux et activités éducatives', color: 'bg-green-100 text-green-600', tags: ['jeu', 'apprendre', 'education'], role: 'senior' },
  { name: 'Lumni', url: 'https://www.lumni.fr', icon: <BookOpen />, description: 'Ressources éducatives gratuites', color: 'bg-indigo-100 text-indigo-600', tags: ['ecole', 'devoirs', 'apprendre', 'video'], role: 'senior' },
  { name: 'Tidou', url: 'http://www.tidou.fr', icon: <Smile />, description: 'Jeux éducatifs pour les petits', color: 'bg-pink-100 text-pink-600', tags: ['jeu', 'petit', 'enfant'], role: 'senior' },
  
  // Adult Sites
  { name: 'Qwant Search', url: 'https://www.qwant.com', icon: <Search />, description: 'Le moteur de recherche qui respecte votre vie privée', color: 'bg-blue-100 text-blue-600', tags: ['recherche', 'web', 'prive'], role: 'adult' },
  { name: 'Le Monde', url: 'https://www.lemonde.fr', icon: <BookOpen />, description: 'Actualités internationales et nationales', color: 'bg-gray-100 text-gray-800', tags: ['news', 'actualite', 'journal'], role: 'adult' },
  { name: 'GitHub', url: 'https://github.com', icon: <Zap />, description: 'Plateforme de développement collaboratif', color: 'bg-indigo-100 text-indigo-600', tags: ['code', 'dev', 'git'], role: 'adult' },
  { name: 'Notion', url: 'https://www.notion.so', icon: <Settings />, description: 'Espace de travail tout-en-un', color: 'bg-purple-100 text-purple-600', tags: ['travail', 'note', 'organisation'], role: 'adult' },
  { name: 'LinkedIn', url: 'https://www.linkedin.com', icon: <User />, description: 'Réseau social professionnel', color: 'bg-blue-200 text-blue-800', tags: ['travail', 'reseau', 'pro'], role: 'adult' },
  { name: 'Wikipedia', url: 'https://fr.wikipedia.org', icon: <Globe />, description: 'L\'encyclopédie libre', color: 'bg-gray-200 text-gray-700', tags: ['savoir', 'info', 'encyclopedie'], role: 'both' },
];

const SENIOR_SITES = STATIC_SITES.filter(s => s.role === 'senior' || s.role === 'both');
const ADULT_SITES = STATIC_SITES.filter(s => s.role === 'adult' || s.role === 'both');

const AVATARS = [
  '🦊', '🦁', '🐼', '🐨', '🐯', '🐸', '🦄', '🐲'
];

// --- Components ---

const LoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center bg-white">
    <motion.div 
      animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
      transition={{ repeat: Infinity, duration: 2 }}
      className="text-4xl font-bold text-blue-600 flex items-center gap-2"
    >
      <Search className="w-10 h-10" /> Qwuant
    </motion.div>
  </div>
);

const Landing = () => {
  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login Error:", error);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-xl p-10 text-center"
      >
        <div className="flex justify-center mb-6">
          <div className="p-4 bg-blue-50 rounded-2xl">
            <Search className="w-12 h-12 text-blue-600" />
          </div>
        </div>
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Qwuant Senior</h1>
        <p className="text-gray-500 mb-10">Le portail web qui s'adapte à vous, en toute sécurité.</p>
        
        <button 
          onClick={handleLogin}
          className="w-full py-4 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-2xl transition-all flex items-center justify-center gap-3 shadow-lg shadow-blue-200"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6 bg-white rounded-full p-1" alt="Google" />
          Continuer avec Google
        </button>
        
        <div className="mt-8 flex items-center justify-center gap-4 text-xs text-gray-400 uppercase tracking-widest">
          <div className="h-px w-8 bg-gray-200"></div>
          Sécurisé & Privé
          <div className="h-px w-8 bg-gray-200"></div>
        </div>
      </motion.div>
    </div>
  );
};

const Onboarding = ({ user, onComplete }: { user: any, onComplete: (profile: UserProfile) => void }) => {
  const [username, setUsername] = useState(user.displayName?.split(' ')[0] || '');
  const [age, setAge] = useState<number | ''>('');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATARS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || age === '' || age < 0) return;

    setIsSubmitting(true);
    const role = age >= ADULT_AGE_THRESHOLD ? 'adult' : 'senior';
    
    const profile: UserProfile = {
      username,
      age: Number(age),
      avatar: selectedAvatar,
      role,
      onboarded: true,
      uid: user.uid
    };

    try {
      await setDoc(doc(db, 'users', user.uid), {
        ...profile,
        createdAt: serverTimestamp()
      });
      onComplete(profile);
    } catch (error) {
      console.error("Onboarding Error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-xl w-full bg-white rounded-3xl shadow-xl overflow-hidden"
      >
        <div className="bg-blue-600 p-8 text-white text-center">
          <h2 className="text-3xl font-bold mb-2">Bienvenue !</h2>
          <p className="opacity-80">Personnalisons ton expérience Qwuant.</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-10 space-y-8">
          {/* Avatar Selection */}
          <div className="space-y-4">
            <label className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Choisis ton avatar</label>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
              {AVATARS.map(a => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setSelectedAvatar(a)}
                  className={`text-3xl p-2 rounded-2xl transition-all ${selectedAvatar === a ? 'bg-blue-100 ring-2 ring-blue-600' : 'hover:bg-gray-100'}`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          {/* Username */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Nom d'utilisateur</label>
            <input 
              type="text" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ex: SuperExplorateur"
              className="w-full p-4 bg-gray-50 border-2 border-transparent focus:border-blue-600 focus:bg-white rounded-2xl transition-all outline-none"
              required
            />
          </div>

          {/* Age */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Quel âge as-tu ?</label>
            <input 
              type="number" 
              value={age}
              onChange={(e) => setAge(e.target.value === '' ? '' : Number(e.target.value))}
              placeholder="Ton âge"
              className="w-full p-4 bg-gray-50 border-2 border-transparent focus:border-blue-600 focus:bg-white rounded-2xl transition-all outline-none"
              required
            />
            <p className="text-xs text-gray-400">Cela nous aide à sécuriser ton expérience.</p>
          </div>

          <button 
            type="submit"
            disabled={isSubmitting}
            className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-100"
          >
            C'est parti <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </motion.div>
    </div>
  );
};

const Dashboard = ({ profile }: { profile: UserProfile }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ExternalSite[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const isSenior = profile.role === 'senior';
  const defaultSites = isSenior ? SENIOR_SITES : ADULT_SITES;

  const performAISearch = useCallback(async (query: string) => {
    if (!query.trim()) return;
    setIsSearching(true);

    try {
      const prompt = `Génère une liste de 8 sites web officiels et populaires correspondant à la recherche "${query}" pour un utilisateur de type "${profile.role}" (âge: ${profile.age}). 
      Si c'est un enfant (senior), propose uniquement des sites éducatifs, ludiques et sécurisés. 
      Si c'est un adulte, propose des sites d'actualités, de travail, ou de services officiels.
      Retourne uniquement un tableau JSON d'objets avec les propriétés: name, url, description, color (une classe Tailwind de type bg-color-100 text-color-600).`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                url: { type: Type.STRING },
                description: { type: Type.STRING },
                color: { type: Type.STRING }
              },
              required: ["name", "url", "description", "color"]
            }
          }
        }
      });

      const results = JSON.parse(response.text || '[]');
      setSearchResults(results);
    } catch (error) {
      console.error("AI Search Error:", error);
      // Fallback to local filtering if AI fails
      const localFiltered = (isSenior ? SENIOR_SITES : ADULT_SITES).filter(site => 
        site.name.toLowerCase().includes(query.toLowerCase()) || 
        site.description.toLowerCase().includes(query.toLowerCase())
      );
      setSearchResults(localFiltered);
    } finally {
      setIsSearching(false);
    }
  }, [profile.role, profile.age, isSenior]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchQuery.trim()) {
        performAISearch(searchQuery);
      } else {
        setSearchResults([]);
      }
    }, 800);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, performAISearch]);

  const displaySites = searchQuery.trim() !== '' ? searchResults : defaultSites;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-2xl text-blue-600">
            <Search className="w-8 h-8" />
            <span>Qwuant {isSenior ? 'Senior' : 'Adult'}</span>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end">
              <span className="font-semibold text-gray-900">{profile.username}</span>
              <span className="text-xs text-gray-400 capitalize">{profile.role}</span>
            </div>
            <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center text-2xl shadow-inner">
              {profile.avatar}
            </div>
            <button 
              onClick={() => signOut(auth)}
              className="p-2 text-gray-400 hover:text-red-500 transition-colors"
              title="Déconnexion"
            >
              <LogOut className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {/* Welcome Hero */}
        <div className="mb-16">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-full text-sm font-medium">
              {isSenior ? <Baby className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
              Mode {isSenior ? 'Enfant Sécurisé' : 'Adulte Privé'} activé
            </div>
            <h2 className="text-5xl font-bold text-gray-900 leading-tight">
              Bonjour, <span className="text-blue-600">{profile.username}</span> ! <br />
              Que veux-tu explorer aujourd'hui ?
            </h2>
          </motion.div>
        </div>

        {/* Search Bar */}
        <div className="mb-16 relative">
          <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none">
            {isSearching ? <Loader2 className="w-6 h-6 text-blue-600 animate-spin" /> : <Search className="w-6 h-6 text-gray-400" />}
          </div>
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Rechercher sur Qwuant ${isSenior ? 'Senior' : 'Adult'}...`}
            className="w-full p-6 pl-16 bg-white border-none rounded-3xl shadow-xl shadow-gray-200/50 text-xl outline-none focus:ring-4 focus:ring-blue-100 transition-all"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-36 inset-y-4 px-4 text-gray-400 hover:text-gray-600"
            >
              Effacer
            </button>
          )}
          <button 
            onClick={() => performAISearch(searchQuery)}
            className="absolute right-4 inset-y-4 px-6 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 transition-all flex items-center gap-2"
          >
            Rechercher <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Access Sites / Search Results */}
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-yellow-500" />
              {searchQuery.trim() !== '' ? `Résultats intelligents pour "${searchQuery}"` : 'Tes sites préférés'}
            </h3>
          </div>
          
          <AnimatePresence mode="popLayout">
            {displaySites.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {displaySites.map((site, idx) => (
                  <motion.a
                    key={site.name + idx}
                    href={site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.05 }}
                    className="group bg-white p-8 rounded-3xl shadow-lg hover:shadow-2xl hover:-translate-y-2 transition-all border border-gray-50"
                  >
                    <div className={`w-14 h-14 ${site.color || 'bg-blue-50 text-blue-600'} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                      {site.icon ? React.cloneElement(site.icon as React.ReactElement, { className: 'w-8 h-8' }) : <Globe className="w-8 h-8" />}
                    </div>
                    <h4 className="text-xl font-bold text-gray-900 mb-2">{site.name}</h4>
                    <p className="text-gray-500 text-sm leading-relaxed line-clamp-2">{site.description}</p>
                    <div className="mt-6 flex items-center text-blue-600 font-bold text-sm opacity-0 group-hover:opacity-100 transition-opacity">
                      Visiter <ArrowRight className="w-4 h-4 ml-2" />
                    </div>
                  </motion.a>
                ))}
              </div>
            ) : (
              !isSearching && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-gray-100"
                >
                  <div className="text-5xl mb-4">🔍</div>
                  <h4 className="text-xl font-bold text-gray-900">Aucun site trouvé</h4>
                  <p className="text-gray-500">Essaie une autre recherche !</p>
                </motion.div>
              )
            )}
          </AnimatePresence>
          
          {isSearching && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="bg-white p-8 rounded-3xl shadow-lg border border-gray-50 h-64">
                  <div className="w-14 h-14 bg-gray-100 rounded-2xl mb-6"></div>
                  <div className="h-6 bg-gray-100 rounded w-3/4 mb-4"></div>
                  <div className="h-4 bg-gray-100 rounded w-full mb-2"></div>
                  <div className="h-4 bg-gray-100 rounded w-5/6"></div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Info */}
        <div className="mt-24 p-12 bg-white rounded-[3rem] border border-gray-100 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 bg-green-50 rounded-3xl flex items-center justify-center">
              <ShieldCheck className="w-10 h-10 text-green-600" />
            </div>
            <div>
              <h4 className="text-xl font-bold text-gray-900">Ta vie privée est protégée</h4>
              <p className="text-gray-500 max-w-md">Qwuant ne suit pas tes recherches et ne vend pas tes données. Navigue en toute tranquillité.</p>
            </div>
          </div>
          <div className="flex gap-4">
            <button className="px-6 py-3 bg-gray-50 hover:bg-gray-100 text-gray-600 font-semibold rounded-2xl transition-all">
              Aide
            </button>
            <button className="px-6 py-3 bg-gray-50 hover:bg-gray-100 text-gray-600 font-semibold rounded-2xl transition-all">
              Paramètres
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default function App() {
  const [user, loading] = useAuthState(auth);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      if (user) {
        setProfileLoading(true);
        try {
          const docRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            setProfile(null);
          }
        } catch (error) {
          console.error("Fetch Profile Error:", error);
        } finally {
          setProfileLoading(false);
        }
      } else {
        setProfile(null);
        setProfileLoading(false);
      }
    };

    fetchProfile();
  }, [user]);

  if (loading || profileLoading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Landing />;
  }

  if (!profile) {
    return <Onboarding user={user} onComplete={setProfile} />;
  }

  return <Dashboard profile={profile} />;
}
