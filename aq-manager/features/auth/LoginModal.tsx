
import React, { useState } from 'react';
import { Lock, ArrowRight, UserCircle2, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { AuthService } from '../../services/mockDataService';
import { User } from '../../types';

interface LoginModalProps {
    onLoginSuccess: (user: User) => void;
}

const LoginModal: React.FC<LoginModalProps> = ({ onLoginSuccess }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            const user = await AuthService.login(username, password);
            if (user) {
                onLoginSuccess(user);
            } else {
                setError('Credenziali non valide');
                setIsLoading(false);
            }
        } catch (err) {
            setError('Errore di connessione');
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-900/90 backdrop-blur-xl flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 relative overflow-hidden animate-in zoom-in-95 duration-500 ring-4 ring-white/10">
                
                {/* Decoration */}
                <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                    <Lock size={180} />
                </div>

                <div className="relative z-10 flex flex-col items-center">
                    <div className="w-24 h-24 bg-slate-900 rounded-[2rem] flex items-center justify-center mb-6 shadow-2xl shadow-slate-900/50">
                        <ShieldCheck size={48} className="text-white"/>
                    </div>
                    
                    <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter mb-2">AQ Manager</h2>
                    <p className="text-slate-500 font-medium text-sm mb-8">Accesso Riservato</p>

                    <form onSubmit={handleSubmit} className="w-full space-y-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-4">Username</label>
                            <div className="relative group">
                                <input 
                                    type="text" 
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 pl-12 pr-4 font-bold text-slate-800 outline-none focus:bg-white focus:border-indigo-500 transition-all placeholder:text-slate-300"
                                    placeholder="Nome Utente"
                                    autoFocus
                                />
                                <UserCircle2 className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={20}/>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-4">Password</label>
                            <div className="relative group">
                                <input 
                                    type="password" 
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 pl-12 pr-4 font-bold text-slate-800 outline-none focus:bg-white focus:border-indigo-500 transition-all placeholder:text-slate-300"
                                    placeholder="••••••••"
                                />
                                <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={20}/>
                            </div>
                        </div>

                        {error && (
                            <div className="bg-red-50 text-red-600 text-xs font-bold p-3 rounded-xl text-center border border-red-100 animate-in shake">
                                {error}
                            </div>
                        )}

                        <button 
                            type="submit" 
                            disabled={isLoading || !username || !password}
                            className="w-full py-5 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl hover:bg-indigo-600 hover:shadow-indigo-500/30 hover:-translate-y-1 active:scale-95 transition-all flex items-center justify-center gap-3 mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isLoading ? <Loader2 size={20} className="animate-spin"/> : <>Accedi <ArrowRight size={20}/></>}
                        </button>
                    </form>
                </div>
            </div>
            
            <div className="fixed bottom-4 text-slate-500 text-[10px] font-mono opacity-50">
                Protected by Secure Gatekeeper
            </div>
        </div>
    );
};

export default LoginModal;
