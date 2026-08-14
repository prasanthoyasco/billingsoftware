import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChefHat, Delete, HelpCircle, AlertCircle, Monitor } from 'lucide-react';
import { message } from 'antd';
import axios from 'axios';
import { BASE_API } from '../api/api.js';

export default function KDSLogin() {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleKeyPress = async (num) => {
    if (loading) return;
    setErrorMsg('');
    
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      
      // Auto-submit once 4 digits are entered
      if (newPin.length === 4) {
        await submitPin(newPin);
      }
    }
  };

  const handleClear = () => {
    if (loading) return;
    setPin('');
    setErrorMsg('');
  };

  const handleDelete = () => {
    if (loading) return;
    setPin(prev => prev.slice(0, -1));
    setErrorMsg('');
  };

  const submitPin = async (finalPin) => {
    setLoading(true);
    try {
      const response = await axios.post(`${BASE_API}/user/kitchen/login`, { pin: finalPin });
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      
      message.success(`KDS Access Granted: ${user.username}`);
      navigate('/kds');
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Invalid credentials or PIN');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen max-h-screen w-full bg-[#f8fafc] flex flex-col items-center justify-center p-6 text-slate-800 font-sans relative overflow-hidden">
      {/* Background radial gradients for premium feel */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/10 right-1/10 w-[300px] h-[300px] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-[360px] flex flex-col items-center space-y-6 z-10">
        {/* Logo/Icon */}
        <div className="flex flex-col items-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 transform hover:scale-105 transition-transform duration-300">
            <Monitor size={32} className="text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-800">RHR Kitchen System</h1>
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-widest mt-1">Kitchen Display (KDS)</p>
          </div>
        </div>

        {/* PIN Indicators */}
        <div className="w-full bg-white/80 backdrop-blur-xl border border-slate-200/80 rounded-xl p-4 flex flex-col items-center space-y-6 shadow-xl shadow-slate-100">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest text-center mb-6">
            {loading ? 'Verifying Station...' : 'Enter KDS Station PIN'}
          </p>

          <div className="flex justify-center gap-5">
            {[0, 1, 2, 3].map(idx => (
              <div
                key={idx}
                className={`w-3 h-3 rounded-full border-2 transition-all duration-200 ${
                  pin.length > idx
                    ? 'bg-indigo-600 border-indigo-500 scale-110 shadow-[0_0_10px_rgba(99,102,241,0.5)]'
                    : 'border-slate-200 bg-slate-100'
                }`}
              />
            ))}
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-100 px-4 py-2 rounded-xl text-xs w-full justify-center animate-shake">
              <AlertCircle size={14} />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Numeric keypad grid */}
        <div className="grid grid-cols-3 gap-4 w-full px-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
            <button
              key={num}
              onClick={() => handleKeyPress(num.toString())}
              disabled={loading}
              className="h-12 rounded-md bg-white hover:bg-slate-50 active:bg-indigo-600 active:text-white border border-slate-200 flex items-center justify-center text-xl font-bold text-slate-700 hover:text-slate-900 shadow-sm shadow-slate-100/50 transform active:scale-95 transition-all duration-150 focus:outline-none"
            >
              {num}
            </button>
          ))}
          <button
            onClick={handleClear}
            disabled={loading || pin.length === 0}
            className="h-12 rounded-md bg-slate-100/50 hover:bg-slate-100/80 border border-slate-200/50 flex items-center justify-center text-xs font-semibold text-slate-500 hover:text-red-600 shadow-sm transition-colors focus:outline-none"
          >
            CLEAR
          </button>
          <button
            onClick={() => handleKeyPress('0')}
            disabled={loading}
            className="h-12 rounded-md bg-white hover:bg-slate-50 active:bg-indigo-600 active:text-white border border-slate-200 flex items-center justify-center text-xl font-bold text-slate-700 hover:text-slate-900 shadow-sm shadow-slate-100/50 transform active:scale-95 transition-all duration-150 focus:outline-none"
          >
            0
          </button>
          <button
            onClick={handleDelete}
            disabled={loading || pin.length === 0}
            className="h-12 rounded-md bg-slate-100/50 hover:bg-slate-100/80 border border-slate-200/50 flex items-center justify-center text-slate-500 hover:text-indigo-600 shadow-sm transition-colors focus:outline-none"
          >
            <Delete size={20} />
          </button>
        </div>

        <div className="text-center pt-2 flex items-center gap-1.5 justify-center text-slate-400 text-xs">
          <HelpCircle size={13} />
          <span>Need KDS setup assistance? Contact POS Admin</span>
        </div>
      </div>
    </div>
  );
}
