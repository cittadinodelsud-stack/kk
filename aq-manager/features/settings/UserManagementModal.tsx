
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, User, Shield, PenTool, Stamp, Save, Trash2, Plus, Lock, UserPlus, Upload, Image as ImageIcon, Maximize2, Eraser, Check, Sliders, Database, ChevronDown, ChevronUp, AlertTriangle, Eye, CheckCircle2, UserMinus, Ban, EyeOff, LayoutGrid, Key, Edit3, ArrowLeft, MousePointer2, Activity } from 'lucide-react';
import { User as UserType, UserRole, AccordoQuadro } from '../../types';
import { AuthService, DataService } from '../../services/mockDataService';

interface Point { x: number; y: number; }
interface Stroke { points: Point[]; }

interface UserManagementModalProps {
    currentUser: UserType;
    onClose: () => void;
    onUpdateUser: (user: UserType) => void;
    onDataChange?: () => void;
}

// --- EXTRACTED COMPONENT TO FIX KEY PROP ISSUE ---
interface UserCardProps {
    user: UserType;
    currentUser: UserType;
    onDelete: (user: UserType) => void;
    onEdit: (user: UserType) => void;
}

const UserCard: React.FC<UserCardProps> = ({ user, currentUser, onDelete, onEdit }) => (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-indigo-300 hover:shadow-md transition-all group flex flex-col justify-between h-full">
        <div>
            <div className="flex justify-between items-start mb-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${user.role === 'ADMIN' ? 'bg-purple-100 text-purple-600' : 'bg-slate-100 text-slate-500'}`}>
                    {user.role === 'ADMIN' ? <Shield size={20}/> : <User size={20}/>}
                </div>
                {user.username !== 'admin' && user.username !== currentUser.username && (
                    <button onClick={(e) => { e.stopPropagation(); onDelete(user); }} className="text-slate-300 hover:text-red-500 p-2 rounded-lg hover:bg-red-50 transition-colors">
                        <Trash2 size={16}/>
                    </button>
                )}
            </div>
            
            <h4 className="font-bold text-slate-800 text-sm truncate">{user.displayName || user.username}</h4>
            <p className="text-xs text-slate-400 font-mono mb-4">@{user.username}</p>
            
            <div className="flex gap-2 mb-4">
                <span className={`text-[10px] font-black px-2 py-1 rounded border uppercase ${user.role === 'ADMIN' ? 'bg-purple-50 text-purple-700 border-purple-100' : 'bg-slate-50 text-slate-600 border-slate-100'}`}>
                    {user.role}
                </span>
                {user.role !== 'ADMIN' && (
                    <span className="text-[10px] font-bold bg-blue-50 text-blue-600 px-2 py-1 rounded border border-blue-100 flex items-center gap-1">
                        <Database size={10}/> {user.allowedIds?.length || 0}
                    </span>
                )}
            </div>
        </div>

        <button onClick={() => onEdit(user)} className="w-full py-2.5 rounded-xl border-2 border-slate-100 text-slate-600 font-bold text-xs uppercase hover:border-indigo-500 hover:text-indigo-600 transition-all flex items-center justify-center gap-2">
            <Edit3 size={14}/> Modifica
        </button>
    </div>
);

const UserManagementModal: React.FC<UserManagementModalProps> = ({ currentUser, onClose, onUpdateUser, onDataChange }) => {
    const [activeTab, setActiveTab] = useState<'PROFILE' | 'USERS'>('PROFILE');
    const [users, setUsers] = useState<UserType[]>([]);
    const [allAQs, setAllAQs] = useState<AccordoQuadro[]>([]); 
    
    // --- USER MANAGEMENT STATES ---
    const [viewMode, setViewMode] = useState<'LIST' | 'FORM'>('LIST');
    const [editTarget, setEditTarget] = useState<UserType | null>(null); // Se null = creazione nuovo
    
    // Form States
    const [formUsername, setFormUsername] = useState('');
    const [formPassword, setFormPassword] = useState('');
    const [formDisplayName, setFormDisplayName] = useState('');
    const [formRole, setFormRole] = useState<UserRole>('USER');
    const [formAllowedIds, setFormAllowedIds] = useState<string[]>([]);
    const [showPassword, setShowPassword] = useState(false);

    // Profile States (My Profile)
    const [myDisplayName, setMyDisplayName] = useState('');
    const [myPassword, setMyPassword] = useState('');
    const [mySignature, setMySignature] = useState('');
    const [myStamp, setMyStamp] = useState('');
    
    // UI Helpers
    const [userToDelete, setUserToDelete] = useState<UserType | null>(null);
    const [isSigModalOpen, setIsSigModalOpen] = useState(false);
    
    // SIGNATURE SETTINGS
    const [sigSettings, setSigSettings] = useState({ 
        size: 3, 
        smoothing: 0.5 
    });

    // Canvas Refs
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const isDrawing = useRef(false);
    const history = useRef<Stroke[]>([]);
    const currentStroke = useRef<Point[]>([]);

    // --- LOAD DATA ---
    useEffect(() => {
        const loadUsers = async () => {
            try {
                const freshUsers = await AuthService.fetchUsers();
                setUsers(freshUsers);

                // Load My Profile Data from fresh fetch
                const myData = freshUsers.find(u => u.username === currentUser.username);
                if (myData) {
                    setMyDisplayName(myData.displayName || '');
                    setMyPassword(myData.password);
                    setMySignature(myData.signature || '');
                    setMyStamp(myData.stamp || '');
                }
            } catch (e) {
                console.error("Errore caricamento utenti", e);
            }
        };
        loadUsers();

        // Load AQs for permissions
        const loadAQs = async () => {
            if (currentUser.role === 'ADMIN') {
                const aqs = await DataService.getAllAQs({ role: 'ADMIN' } as UserType);
                setAllAQs(aqs);
            }
        };
        loadAQs();
    }, [currentUser.username, currentUser.role, viewMode]);

    // --- CANVAS LOGIC (Signature) ---
    
    // 1. Resize Canvas on Open
    useEffect(() => {
        if (isSigModalOpen && canvasRef.current) {
            const canvas = canvasRef.current;
            const parent = canvas.parentElement;
            if (parent) {
                // Set internal resolution to match display size for sharpness and correct coordinates
                canvas.width = parent.clientWidth;
                canvas.height = parent.clientHeight;
                renderCanvas();
            }
        }
    }, [isSigModalOpen]);

    // 2. Re-render on Settings Change (Live Update)
    useEffect(() => {
        if (isSigModalOpen) {
            renderCanvas();
        }
    }, [sigSettings, isSigModalOpen]);

    const renderCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        ctx.lineCap = 'round'; 
        ctx.lineJoin = 'round'; 
        ctx.strokeStyle = '#000000';
        
        // Use current settings for ALL strokes to allow live preview editing
        ctx.lineWidth = sigSettings.size;

        const allStrokes = [...history.current];
        if (isDrawing.current && currentStroke.current.length > 0) {
            allStrokes.push({ points: currentStroke.current });
        }

        allStrokes.forEach(stroke => {
            const points = stroke.points;
            if (points.length < 1) return;

            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);

            // Use Quadratic Bezier curves for smoothing
            for (let i = 1; i < points.length - 1; i++) {
                const p1 = points[i];
                const p2 = points[i + 1];
                
                const midPoint = {
                    x: (p1.x + p2.x) / 2,
                    y: (p1.y + p2.y) / 2
                };
                
                ctx.quadraticCurveTo(p1.x, p1.y, midPoint.x, midPoint.y);
            }

            if (points.length > 1) {
                const last = points[points.length - 1];
                ctx.lineTo(last.x, last.y);
            } else {
                ctx.lineTo(points[0].x, points[0].y); 
            }
            
            ctx.stroke();
        });
    }, [sigSettings]); 

    const getPoint = (e: any): Point => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        return { 
            x: clientX - rect.left, 
            y: clientY - rect.top 
        };
    };

    const startDrawing = (e: any) => { 
        e.preventDefault(); 
        isDrawing.current = true; 
        currentStroke.current = [getPoint(e)]; 
        renderCanvas(); 
    };

    const draw = (e: any) => { 
        if (!isDrawing.current) return; 
        e.preventDefault();
        
        const rawPoint = getPoint(e);
        
        if (currentStroke.current.length > 0) {
            const lastPoint = currentStroke.current[currentStroke.current.length - 1];
            // Apply smoothing only during drawing input
            const factor = 1 - sigSettings.smoothing; 
            
            const smoothedPoint = {
                x: lastPoint.x + (rawPoint.x - lastPoint.x) * factor,
                y: lastPoint.y + (rawPoint.y - lastPoint.y) * factor
            };
            
            currentStroke.current.push(smoothedPoint);
        } else {
            currentStroke.current.push(rawPoint);
        }

        requestAnimationFrame(renderCanvas); 
    };

    const stopDrawing = (e: any) => { 
        if (!isDrawing.current) return; 
        e.preventDefault();
        isDrawing.current = false; 
        history.current.push({ points: [...currentStroke.current] }); 
        currentStroke.current = []; 
        renderCanvas(); 
    };

    const clearSignature = () => { 
        history.current = []; 
        currentStroke.current = []; 
        renderCanvas(); 
        setMySignature(''); 
    };

    const saveSignature = () => { 
        if (canvasRef.current) { 
            setMySignature(canvasRef.current.toDataURL()); 
            setIsSigModalOpen(false); 
        } 
    };

    const handleStampUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = () => setMyStamp(reader.result as string);
            reader.readAsDataURL(e.target.files[0]);
        }
    };

    // --- PROFILE ACTIONS ---
    const handleSaveProfile = async () => {
        const updatedMe: UserType = {
            ...currentUser,
            displayName: myDisplayName,
            password: myPassword,
            signature: currentUser.role === 'ADMIN' ? undefined : mySignature,
            stamp: currentUser.role === 'ADMIN' ? undefined : myStamp
        };
        await AuthService.updateUser(updatedMe);
        onUpdateUser(updatedMe);
        onClose();
    };

    // --- USER MANAGEMENT ACTIONS ---
    const openCreateForm = () => {
        setEditTarget(null);
        setFormUsername('');
        setFormPassword('');
        setFormDisplayName('');
        setFormRole('USER');
        setFormAllowedIds([]);
        setViewMode('FORM');
    };

    const openEditForm = (user: UserType) => {
        setEditTarget(user);
        setFormUsername(user.username);
        setFormPassword(user.password);
        setFormDisplayName(user.displayName || '');
        setFormRole(user.role);
        setFormAllowedIds(user.allowedIds || []);
        setViewMode('FORM');
    };

    const togglePermission = (aqId: string) => {
        if (formAllowedIds.includes(aqId)) {
            setFormAllowedIds(formAllowedIds.filter(id => id !== aqId));
        } else {
            setFormAllowedIds([...formAllowedIds, aqId]);
        }
    };

    const handleSaveUser = async () => {
        if (!formUsername || !formPassword) return;

        const userData: UserType = {
            username: formUsername,
            password: formPassword,
            displayName: formDisplayName,
            role: formRole,
            allowedIds: formRole === 'ADMIN' ? [] : formAllowedIds, 
            signature: editTarget?.signature,
            stamp: editTarget?.stamp
        };

        try {
            if (editTarget) {
                await AuthService.updateUserFull(editTarget.username, userData);
            } else {
                await AuthService.createUser(userData);
            }
            
            // Refresh
            const fresh = await AuthService.fetchUsers();
            setUsers(fresh);
            if (onDataChange) onDataChange();
            setViewMode('LIST');
        } catch (e: any) {
            alert(e.message || "Errore durante il salvataggio");
        }
    };

    const handleDeleteUser = async () => {
        if (userToDelete) {
            await AuthService.deleteUser(userToDelete.username);
            const fresh = await AuthService.fetchUsers();
            setUsers(fresh);
            setUserToDelete(null);
            if (onDataChange) onDataChange();
        }
    };

    return createPortal(
        <div className="fixed inset-0 z-[200] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="bg-white w-full max-w-5xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                
                {/* HEADER */}
                <div className="bg-slate-900 p-6 flex justify-between items-center text-white shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/10 rounded-2xl"><User size={24}/></div>
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-tight">Gestione Utenti</h3>
                            <p className="text-xs text-slate-400 font-medium">Profilo e Sicurezza</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="hover:bg-white/10 rounded-full p-2 transition-colors"><X size={24}/></button>
                </div>

                <div className="flex flex-1 overflow-hidden">
                    {/* SIDEBAR NAV */}
                    <div className="w-64 bg-slate-50 border-r border-slate-200 p-4 flex flex-col gap-2 shrink-0">
                        <button onClick={() => setActiveTab('PROFILE')} className={`p-4 rounded-xl text-left font-bold text-sm flex items-center gap-3 transition-all ${activeTab === 'PROFILE' ? 'bg-white shadow-md text-indigo-600 ring-1 ring-slate-100' : 'text-slate-500 hover:bg-slate-100'}`}>
                            <User size={18}/> Il Mio Profilo
                        </button>
                        {currentUser.role === 'ADMIN' && (
                            <button onClick={() => { setActiveTab('USERS'); setViewMode('LIST'); }} className={`p-4 rounded-xl text-left font-bold text-sm flex items-center gap-3 transition-all ${activeTab === 'USERS' ? 'bg-white shadow-md text-indigo-600 ring-1 ring-slate-100' : 'text-slate-500 hover:bg-slate-100'}`}>
                                <Shield size={18}/> Utenti Sistema
                            </button>
                        )}
                    </div>

                    {/* CONTENT AREA */}
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-white relative">
                        
                        {/* 1. MY PROFILE TAB */}
                        {activeTab === 'PROFILE' && (
                            <div className="space-y-8 max-w-2xl mx-auto animate-in fade-in slide-in-from-right-4">
                                <div className="flex items-center justify-between mb-2">
                                    <h4 className="text-lg font-black text-slate-800 uppercase">Modifica Profilo</h4>
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div><label className="block text-xs font-bold text-slate-400 uppercase mb-2">Nome Visualizzato</label><input type="text" value={myDisplayName} onChange={e => setMyDisplayName(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl p-3 font-bold text-slate-700 focus:border-indigo-500 outline-none transition-colors"/></div>
                                    <div><label className="block text-xs font-bold text-slate-400 uppercase mb-2">Password</label><div className="relative"><input type={showPassword ? "text" : "password"} value={myPassword} onChange={e => setMyPassword(e.target.value)} className="w-full border-2 border-slate-200 rounded-xl p-3 font-bold text-slate-700 focus:border-indigo-500 outline-none transition-colors"/><button onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600">{showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}</button></div></div>
                                </div>

                                {currentUser.role !== 'ADMIN' ? (
                                    <>
                                        <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200">
                                            <div className="flex justify-between items-center mb-4"><label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2"><PenTool size={14}/> Firma Digitale</label><button onClick={() => setIsSigModalOpen(true)} className="text-xs font-bold text-indigo-600 hover:underline">Apri Editor</button></div>
                                            <div className="h-32 bg-white rounded-xl border border-slate-200 flex items-center justify-center overflow-hidden cursor-pointer hover:border-indigo-300 transition-colors" onClick={() => setIsSigModalOpen(true)}>
                                                {mySignature ? <img src={mySignature} className="h-full object-contain" alt="Firma"/> : <span className="text-slate-300 text-xs font-bold uppercase">Nessuna Firma</span>}
                                            </div>
                                        </div>
                                        <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200">
                                            <div className="flex justify-between items-center mb-4"><label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2"><Stamp size={14}/> Timbro (PNG)</label></div>
                                            <div className="flex gap-4">
                                                <div className="w-24 h-24 bg-white rounded-xl border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                                                    {myStamp ? <img src={myStamp} className="w-full h-full object-contain p-2" alt="Timbro"/> : <ImageIcon size={24} className="text-slate-300"/>}
                                                </div>
                                                <div className="flex-1 flex flex-col justify-center">
                                                    <input type="file" id="stamp-upload" accept="image/png" className="hidden" onChange={handleStampUpload}/>
                                                    <label htmlFor="stamp-upload" className="bg-white border border-slate-300 text-slate-600 px-4 py-2 rounded-xl font-bold text-xs uppercase cursor-pointer hover:bg-slate-50 w-fit flex items-center gap-2 shadow-sm"><Upload size={14}/> Carica Immagine</label>
                                                    <p className="text-[10px] text-slate-400 mt-2">Formato consigliato: PNG Trasparente 300x300px</p>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 flex items-center gap-3">
                                        <Ban size={16} className="text-slate-400"/><span>Il profilo <strong>ADMIN</strong> non richiede firma digitale o timbro.</span>
                                    </div>
                                )}

                                <div className="pt-4 border-t border-slate-100">
                                    <button onClick={handleSaveProfile} className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-black transition-all shadow-lg flex items-center justify-center gap-2">
                                        <Save size={18}/> Salva Modifiche
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* 2. USERS MANAGEMENT TAB (Code omitted for brevity as it's identical) */}
                        {activeTab === 'USERS' && (
                            <div className="h-full flex flex-col">
                                {viewMode === 'LIST' ? (
                                    // LIST VIEW
                                    <div className="space-y-6 animate-in fade-in">
                                        <div className="flex justify-between items-center">
                                            <h4 className="text-lg font-black text-slate-800 uppercase flex items-center gap-2"><LayoutGrid size={20} className="text-slate-400"/> Elenco Utenti</h4>
                                            <button onClick={openCreateForm} className="bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs uppercase shadow-lg shadow-emerald-200 flex items-center gap-2 transition-all hover:scale-105">
                                                <Plus size={16}/> Aggiungi Utente
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                            {users.map(u => (
                                                <UserCard 
                                                    key={u.username} 
                                                    user={u} 
                                                    currentUser={currentUser} 
                                                    onDelete={setUserToDelete} 
                                                    onEdit={openEditForm} 
                                                />
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    // FORM VIEW (Create / Edit)
                                    <div className="max-w-3xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4">
                                        <div className="flex items-center gap-4 mb-8 pb-4 border-b border-slate-100">
                                            <button onClick={() => setViewMode('LIST')} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400"><ArrowLeft size={24}/></button>
                                            <div>
                                                <h4 className="text-xl font-black text-slate-800 uppercase tracking-tight">{editTarget ? 'Modifica Utente' : 'Nuovo Utente'}</h4>
                                                <p className="text-xs text-slate-500 font-medium">{editTarget ? `Aggiorna i dati di @${editTarget.username}` : 'Crea un nuovo accesso al sistema'}</p>
                                            </div>
                                        </div>

                                        <div className="space-y-8">
                                            {/* CREDENZIALI */}
                                            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200">
                                                <h5 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Key size={14}/> Credenziali</h5>
                                                <div className="grid grid-cols-2 gap-6">
                                                    <div>
                                                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2 ml-1">Username</label>
                                                        <input type="text" value={formUsername} onChange={e => setFormUsername(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all"/>
                                                    </div>
                                                    <div>
                                                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2 ml-1">Password</label>
                                                        <div className="relative">
                                                            <input type={showPassword ? "text" : "password"} value={formPassword} onChange={e => setFormPassword(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all"/>
                                                            <button onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600">{showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}</button>
                                                        </div>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2 ml-1">Nome Visualizzato</label>
                                                        <input type="text" value={formDisplayName} onChange={e => setFormDisplayName(e.target.value)} placeholder="Es. Mario Rossi" className="w-full bg-white border border-slate-300 rounded-xl p-3 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 transition-all"/>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* RUOLO E PERMESSI */}
                                            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200">
                                                <h5 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2"><Shield size={14}/> Ruolo e Accessi</h5>
                                                
                                                <div className="flex gap-4 mb-6">
                                                    {['USER', 'ADMIN'].map(role => (
                                                        <button 
                                                            key={role}
                                                            onClick={() => setFormRole(role as UserRole)}
                                                            className={`flex-1 py-3 rounded-xl font-bold text-xs uppercase border-2 transition-all ${formRole === role ? (role === 'ADMIN' ? 'bg-purple-100 border-purple-500 text-purple-800' : 'bg-blue-100 border-blue-500 text-blue-800') : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300'}`}
                                                        >
                                                            {role}
                                                        </button>
                                                    ))}
                                                </div>

                                                {formRole === 'ADMIN' ? (
                                                    <div className="p-4 bg-purple-100 border border-purple-200 rounded-xl flex items-center gap-3 text-purple-800">
                                                        <CheckCircle2 size={20}/>
                                                        <div>
                                                            <p className="font-bold text-sm">Accesso Globale Attivo</p>
                                                            <p className="text-[10px] opacity-80">L'amministratore può visualizzare e gestire tutti gli Accordi Quadro.</p>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-2">
                                                        <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">Accordi Quadro Visibili</p>
                                                        <div className="max-h-48 overflow-y-auto custom-scrollbar border border-slate-200 rounded-xl bg-white">
                                                            {allAQs.length === 0 && <p className="text-xs text-slate-400 p-4 italic text-center">Nessun AQ disponibile.</p>}
                                                            {allAQs.map(aq => (
                                                                <label key={aq.id} className={`flex items-center gap-3 p-3 border-b border-slate-50 last:border-0 cursor-pointer transition-colors ${formAllowedIds.includes(aq.id) ? 'bg-indigo-50/50' : 'hover:bg-slate-50'}`}>
                                                                    <input type="checkbox" checked={formAllowedIds.includes(aq.id)} onChange={() => togglePermission(aq.id)} className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"/>
                                                                    <div className="overflow-hidden">
                                                                        <p className="text-xs font-bold text-slate-700 truncate">{aq.oggetto}</p>
                                                                        <p className="text-[10px] text-slate-400 font-mono">{aq.cig}</p>
                                                                    </div>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="pt-4 border-t border-slate-100 flex gap-4">
                                                <button onClick={() => setViewMode('LIST')} className="flex-1 py-4 bg-white border-2 border-slate-200 text-slate-500 font-bold rounded-2xl hover:bg-slate-50 uppercase text-xs tracking-wider transition-colors">
                                                    Annulla
                                                </button>
                                                <button onClick={handleSaveUser} className="flex-[2] py-4 bg-slate-900 text-white font-black rounded-2xl shadow-xl hover:bg-indigo-600 transition-all uppercase text-xs tracking-widest flex items-center justify-center gap-2">
                                                    <Save size={18}/> Salva Utente
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* DELETE MODAL */}
            {userToDelete && (
                <div className="fixed inset-0 z-[300] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
                    <div className="bg-white w-full max-w-sm rounded-[2rem] p-8 shadow-2xl border-4 border-red-50 relative">
                        <div className="text-center">
                            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-6 shadow-xl mx-auto"><Trash2 size={32}/></div>
                            <h3 className="text-xl font-black text-slate-800 mb-2">Elimina Utente</h3>
                            <p className="text-sm text-slate-600 mb-6">Confermi l'eliminazione di <strong>{userToDelete.username}</strong>?</p>
                            <div className="flex gap-3">
                                <button onClick={() => setUserToDelete(null)} className="flex-1 py-3 bg-slate-100 font-bold rounded-xl text-slate-600">Annulla</button>
                                <button onClick={handleDeleteUser} className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700">Elimina</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* CANVAS MODAL (For Signature) */}
            {isSigModalOpen && (
                <div className="fixed inset-0 z-[300] bg-white flex flex-col animate-in fade-in">
                    <div className="h-16 border-b flex items-center justify-between px-6 bg-slate-50 shrink-0">
                        <span className="font-bold text-slate-800 flex items-center gap-2"><PenTool size={20}/> Editor Firma</span>
                        <div className="flex gap-2">
                            <button onClick={clearSignature} className="px-4 py-2 text-slate-500 hover:bg-slate-200 rounded-xl text-xs font-bold uppercase"><Eraser size={16} className="inline mr-1"/> Pulisci</button>
                            <button onClick={() => setIsSigModalOpen(false)} className="px-4 py-2 text-red-500 hover:bg-red-50 rounded-xl text-xs font-bold uppercase"><X size={16}/></button>
                        </div>
                    </div>
                    <div className="flex-1 bg-white relative cursor-crosshair touch-none overflow-hidden select-none">
                        <canvas 
                            ref={canvasRef} 
                            className="w-full h-full block" 
                            onMouseDown={startDrawing} 
                            onMouseMove={draw} 
                            onMouseUp={stopDrawing} 
                            onMouseLeave={stopDrawing} 
                            onTouchStart={startDrawing} 
                            onTouchMove={draw} 
                            onTouchEnd={stopDrawing}
                        />
                    </div>
                    <div className="bg-white border-t p-6 flex flex-col md:flex-row items-center justify-between gap-6 shrink-0 shadow-[0_-5px_20px_rgba(0,0,0,0.05)] relative z-50">
                        
                        <div className="flex items-center gap-8 flex-1 w-full md:w-auto">
                            <div className="w-full">
                                <label className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase mb-2">
                                    <span className="flex items-center gap-1"><MousePointer2 size={12}/> Spessore Tratto</span>
                                    <span>{sigSettings.size}px</span>
                                </label>
                                <input 
                                    type="range" 
                                    min="1" 
                                    max="15" 
                                    step="0.5" 
                                    value={sigSettings.size} 
                                    onChange={(e) => setSigSettings(p => ({ ...p, size: parseFloat(e.target.value) }))} 
                                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-800"
                                />
                            </div>

                            <div className="w-full">
                                <label className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase mb-2">
                                    <span className="flex items-center gap-1"><Activity size={12}/> Stabilizzazione</span>
                                    <span>{Math.round(sigSettings.smoothing * 100)}%</span>
                                </label>
                                <input 
                                    type="range" 
                                    min="0" 
                                    max="0.9" 
                                    step="0.1" 
                                    value={sigSettings.smoothing} 
                                    onChange={(e) => setSigSettings(p => ({ ...p, smoothing: parseFloat(e.target.value) }))} 
                                    className="w-full h-2 bg-indigo-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                                />
                            </div>
                        </div>

                        <button onClick={saveSignature} className="bg-slate-900 text-white px-8 py-4 rounded-xl font-bold uppercase text-xs shadow-xl hover:scale-105 transition-all flex items-center gap-2">
                            <Check size={18}/> Salva Firma
                        </button>
                    </div>
                </div>
            )}
        </div>,
        document.body
    );
};

export default UserManagementModal;
