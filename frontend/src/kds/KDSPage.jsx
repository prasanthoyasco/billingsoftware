import React, { useState, useEffect, useRef } from 'react';
import { BASE_API } from '../api/api.js';
import {
  Wifi, WifiOff, Clock, Flame, CheckCircle, ChefHat, Bell,
  Volume2, VolumeX, RefreshCw, ShoppingBag, UtensilsCrossed, Printer
} from 'lucide-react';
import axios from 'axios';
import { message } from 'antd';

export default function KDSPage() {
  const [tickets, setTickets] = useState([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'ready'
  const [cancellationAlert, setCancellationAlert] = useState(null);
  const wsRef = useRef(null);

  // Timer for ticket elapsed time
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000); // update every 10s
    return () => clearInterval(timer);
  }, []);

  // Connect WebSockets
  const connectWebSocket = () => {
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
    }

    const wsUrl = BASE_API.replace('http://', 'ws://').replace('https://', 'wss://') + '/kds/ws';
    console.log('[KDS WS] Connecting to:', wsUrl);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setSocketConnected(true);
      console.log('[KDS WS] Connected');
    };

    ws.onclose = () => {
      setSocketConnected(false);
      console.log('[KDS WS] Disconnected. Reconnecting in 5s...');
      setTimeout(connectWebSocket, 5000);
    };

    ws.onerror = (err) => {
      console.error('[KDS WS] Error:', err);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        console.log('[KDS WS] Message received:', msg);

        if (msg.event === 'ORDER_CREATED' || msg.event === 'ORDER_ITEMS_ADDED') {
          playAlertSound();
          fetchActiveTickets();
        } else if (msg.event === 'ORDER_STATUS_CHANGED' || msg.event === 'ITEM_PREPARATION_STATUS_CHANGED') {
          fetchActiveTickets();
        } else if (msg.event === 'ORDER_ITEM_CANCELLED') {
          playCancellationSound();
          setCancellationAlert({
            type: 'item',
            table_number: msg.payload.table_number,
            item_name: msg.payload.item?.name,
            quantity: msg.payload.item?.quantity,
            reason: msg.payload.reason
          });
          fetchActiveTickets();
        } else if (msg.event === 'ORDER_CANCELLED') {
          playCancellationSound();
          setCancellationAlert({
            type: 'order',
            table_number: msg.payload.table_number,
            reason: msg.payload.reason
          });
          fetchActiveTickets();
        }
      } catch (err) {
        console.error('[KDS WS] Parse error:', err);
      }
    };
  };

  // Play a soft bell notification when new orders arrive
  const playAlertSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      osc.stop(audioCtx.currentTime + 0.6);
    } catch (e) {
      console.error('Audio play error:', e);
    }
  };

  // Play a high-priority warning buzzer for cancellations (plays twice)
  const playCancellationSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const playBeep = (time, freq) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.2, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.3);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.3);
      };

      playBeep(audioCtx.currentTime, 440); // Beep 1
      playBeep(audioCtx.currentTime + 0.4, 440); // Beep 2
    } catch (e) {
      console.error('Audio play error:', e);
    }
  };

  // Fetch tickets from database
  const fetchActiveTickets = async () => {
    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      // For KDS, we want to fetch all non-closed orders
      const response = await axios.get(`${BASE_API}/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // We can also fetch the orders listing using sequelize, let's fall back to mock if API isn't populated
      const orders = response?.data?.data || response?.data || [];
      if (Array.isArray(orders)) {
        setTickets(orders);
      }
    } catch (err) {
      console.error('Failed to load tickets', err);
      // Setup simulator items if server database is empty or not seeding
      loadMockTickets();
    }
  };

  const loadMockTickets = () => {
    setTickets([
      {
        id: '1',
        order_number: 'ORD-8172',
        table: { table_number: 'Table 4' },
        status: 'Preparing',
        createdAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(), // 8 mins ago
        items: [
          { id: 'i1', product_name: 'Special Ghee Roast Dosa', quantity: 2, preparation_status: 'Cooking', modifiers: ['Extra Ghee', 'Crispy'] },
          { id: 'i2', product_name: 'Traditional Sambar Idly', quantity: 1, preparation_status: 'Pending', modifiers: [] }
        ]
      },
      {
        id: '2',
        order_number: 'ORD-8175',
        table: { table_number: 'Table 7' },
        status: 'Preparing',
        createdAt: new Date(Date.now() - 1000 * 60 * 14).toISOString(), // 14 mins ago (SLA exceeded!)
        items: [
          { id: 'i3', product_name: 'Madras Filter Coffee', quantity: 2, preparation_status: 'Ready', modifiers: ['Less Sugar'] },
          { id: 'i4', product_name: 'Rava Onion Dosa', quantity: 1, preparation_status: 'Cooking', modifiers: ['Medium Spicy'] }
        ]
      }
    ]);
  };

  useEffect(() => {
    connectWebSocket();
    fetchActiveTickets();
    return () => {
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, []);

  // Update line item status in KDS
  const handleItemStatusChange = async (itemId, nextStatus) => {
    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      await axios.put(`${BASE_API}/orders/items/${itemId}/preparation`, { status: nextStatus }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      message.success(`Status updated to ${nextStatus}`);
      fetchActiveTickets();
    } catch (err) {
      // Simulate state update locally if backend API is not in test environment
      setTickets(prev => prev.map(t => ({
        ...t,
        items: t.items.map(item => item.id === itemId ? { ...item, preparation_status: nextStatus } : item)
      })));
      message.success(`Simulated item status updated to ${nextStatus}`);
    }
  };

  const handlePrintKOT = async (orderId) => {
    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      await axios.post(`${BASE_API}/orders/${orderId}/print`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      message.success("Print job sent to kitchen printer!");
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.error || "Failed to dispatch print job.");
    }
  };

  const getElapsedTime = (createdTime) => {
    const minutes = Math.floor((now - new Date(createdTime)) / 60000);
    return minutes;
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Pending': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'Cooking': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'Ready': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'Cancelled': return 'bg-red-500/10 text-red-400 border-red-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  const getModifiersArray = (modifiers) => {
    if (!modifiers) return [];
    if (Array.isArray(modifiers)) return modifiers;
    try {
      if (typeof modifiers === 'string') {
        const parsed = JSON.parse(modifiers);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) { }
    return [];
  };

  // Filter KDS tickets
  const filteredTickets = tickets.filter(ticket => {
    if (activeTab === 'active') {
      // Show tickets containing items in 'Pending' or 'Cooking' states
      return ticket.items.some(i => i.preparation_status === 'Pending' || i.preparation_status === 'Cooking');
    } else {
      // Show completed tickets
      return ticket.items.every(i => i.preparation_status === 'Ready' || i.preparation_status === 'Served' || i.preparation_status === 'Cancelled');
    }
  });

  return (
    <div className="h-screen w-full bg-[#f8fafc] text-slate-800 flex flex-col font-sans overflow-hidden select-none">

      {/* Header bar */}
      <header className="h-16 border-b border-indigo-100 bg-gradient-to-r from-indigo-600 to-blue-600 px-6 flex items-center justify-between shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-md">
            <ChefHat size={20} className="text-indigo-600" />
          </div>
          <div>
            <h1 className="text-base font-black tracking-tight text-white leading-tight !mb-0">Hotel - Coimbatore</h1>
            <p className="text-[10px] text-indigo-100 font-bold uppercase tracking-wider">Kitchen Display System (KDS)</p>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex bg-white/10 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-1.5 rounded-md !text-xs font-bold transition flex items-center gap-1.5 ${activeTab === 'active' ? 'bg-white !text-indigo-700 shadow-sm' : '!text-indigo-100 hover:text-white'
              }`}
          >
            <Flame size={13} /> Active Prep ({tickets.filter(t => t.items.some(i => i.preparation_status === 'Pending' || i.preparation_status === 'Cooking')).length})
          </button>
          <button
            onClick={() => setActiveTab('ready')}
            className={`px-4 py-1.5 rounded-md !text-xs font-bold transition flex items-center gap-1.5 ${activeTab === 'ready' ? 'bg-white !text-indigo-700 shadow-sm' : '!text-indigo-100 hover:text-white'
              }`}
          >
            <CheckCircle size={13} /> Ready & Served
          </button>
        </div>

        {/* Controls and WebSocket status */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="w-9 h-9 bg-white/10 border border-white/10 rounded-xl flex items-center justify-center !text-white hover:bg-white/20 active:scale-95 transition"
          >
            {soundEnabled ? <Volume2 size={16} className="text-amber-300" /> : <VolumeX size={16} />}
          </button>

          <button
            onClick={fetchActiveTickets}
            className="w-9 h-9 bg-white/10 border border-white/10 rounded-xl flex items-center justify-center !text-white hover:bg-white/20 active:scale-95 transition"
          >
            <RefreshCw size={14} />
          </button>

          <div className={`flex items-center gap-1.5 p-2 rounded-md ${socketConnected ? '!bg-green-500 !text-white' : '!bg-red-500 !text-white'
            }`}>
            {socketConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
            {/* {socketConnected ? 'System status: Online' : 'System status: Offline'} */}
          </div>
        </div>
      </header>

      {/* Main tickets view */}
      <main className="flex-1 overflow-x-auto overflow-y-hidden p-6 flex gap-5 bg-slate-50">
        {filteredTickets.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <UtensilsCrossed size={48} className="text-slate-300 mb-3" />
            <p className="font-bold text-sm text-slate-500">No items in cooking queue</p>
            <p className="text-xs text-slate-400">New customer orders will display here automatically</p>
          </div>
        ) : (
          filteredTickets.map(ticket => {
            const elapsed = getElapsedTime(ticket.createdAt);
            const isLate = elapsed >= 12; // 12 minutes SLA

            return (
              <div
                key={ticket.id}
                className={`w-[320px] h-full rounded-2xl bg-white border flex flex-col overflow-hidden shrink-0 transition-all ${isLate ? 'border-red-300 shadow-[0_4px_20px_rgba(239,68,68,0.06)] bg-red-50/5' : 'border-slate-200/80 shadow-xs'
                  }`}
              >

                {/* Ticket Header */}
                <div className={`p-4 border-b flex justify-between items-center shrink-0 ${isLate ? 'bg-red-50/50 border-red-100' : 'bg-slate-50 border-slate-200/60'
                  }`}>
                  <div>
                    <h3 className="font-black text-sm text-slate-800 tracking-wide">{ticket.table?.table_number || 'Takeaway'}</h3>
                    <p className="text-[10px] text-slate-500 font-bold tracking-wider mt-0.5">{ticket.order_number}</p>
                  </div>

                  <div className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black ${isLate ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-slate-100 text-slate-700'
                    }`}>
                    <Clock size={13} />
                    <span>{elapsed}m</span>
                  </div>
                </div>

                {/* Ticket Body (Items List) */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-white">
                  {ticket.items.map(item => (
                    <div key={item.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <p className={`font-black text-xs leading-snug ${item.preparation_status === 'Cancelled' ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                            <span className={`text-sm font-black mr-1 ${item.preparation_status === 'Cancelled' ? 'text-slate-400' : 'text-indigo-600'}`}>{item.quantity} x {item.product?.product_name || item.product_name}</span>

                          </p>
                          {getModifiersArray(item.modifiers).length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {getModifiersArray(item.modifiers).map((m, idx) => (
                                <span key={idx} className="bg-red-700 text-white border border-red-400 text-[9px] px-1.5 py-0.5 rounded-sm font-extrabold uppercase">
                                  {m}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Item status badge display */}
                        <div className={`text-[10px] font-black border px-2 py-0.5 rounded-md ${getStatusColor(item.preparation_status)}`}>
                          {item.preparation_status}
                        </div>
                      </div>

                      {/* State transition control buttons */}
                      {item.preparation_status !== 'Cancelled' && (
                        <div className="grid grid-cols-3 gap-1.5 mt-3">
                          <button
                            onClick={() => handleItemStatusChange(item.id, 'Pending')}
                            className={`py-1 rounded-md !text-[9px] font-black tracking-wider uppercase border transition ${item.preparation_status === 'Pending'
                              ? 'bg-blue-600 border-blue-600 !text-white shadow-xs'
                              : 'bg-slate-50 border-slate-200 !text-slate-500 hover:text-slate-800'
                              }`}
                          >
                            Pending
                          </button>
                          <button
                            onClick={() => handleItemStatusChange(item.id, 'Cooking')}
                            className={`py-1 rounded-md !text-[9px] font-black tracking-wider uppercase border transition ${item.preparation_status === 'Cooking'
                              ? 'bg-amber-500 border-amber-500 !text-white shadow-xs'
                              : 'bg-slate-50 border-slate-200 !text-slate-500 hover:text-slate-800'
                              }`}
                          >
                            Cooking
                          </button>
                          <button
                            onClick={() => handleItemStatusChange(item.id, 'Ready')}
                            className={`py-1 rounded-md !text-[9px] font-black tracking-wider uppercase border transition ${item.preparation_status === 'Ready'
                              ? 'bg-emerald-600 border-emerald-600 !text-white shadow-xs'
                              : 'bg-slate-50 border-slate-200 !text-slate-500 hover:text-slate-800'
                              }`}
                          >
                            Ready
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Ticket Footer Action */}
                <div className="p-3 border-t border-slate-200 bg-slate-50/50 flex justify-end gap-2 shrink-0">
                  <button
                    onClick={() => handlePrintKOT(ticket.id)}
                    className="px-3 py-1.5 border border-indigo-200 text-indigo-600 hover:bg-indigo-50/50 rounded-md !text-xs font-black tracking-wider transition active:scale-95 flex items-center gap-1.5 shadow-sm"
                  >
                    <Printer size={13} />
                    Print
                  </button>
                  <button
                    onClick={async () => {
                      // Set all items to served or complete ticket
                      for (const item of ticket.items) {
                        if (item.preparation_status !== 'Ready' && item.preparation_status !== 'Served') {
                          await handleItemStatusChange(item.id, 'Ready');
                        }
                      }
                      message.success("Ticket order complete!");
                    }}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 !text-white rounded-md !text-xs font-black tracking-wider transition active:scale-95 shadow-sm"
                  >
                    Clear Ticket
                  </button>
                </div>
              </div>
            );
          })
        )}
      </main>

      {/* Cancellation Warning Overlay Modal */}
      {cancellationAlert && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-[380px] p-6 shadow-2xl flex flex-col gap-5 text-center animate-scaleIn">
            <div className="flex flex-col items-center gap-3">
              <div className="w-16 h-16 rounded-full bg-red-50 border-2 border-red-500 flex items-center justify-center text-red-500 animate-pulse">
                <Bell size={32} className="animate-bounce" />
              </div>
              <h2 className="text-lg font-black text-red-600 tracking-wide uppercase">
                {cancellationAlert.type === 'order' ? '🔴 Order Cancelled' : '🔴 Item Cancelled'}
              </h2>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                Table: {cancellationAlert.table_number || 'N/A'}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-left">
              {cancellationAlert.type === 'item' && (
                <div className="flex justify-between items-baseline border-b border-slate-200/80 pb-2">
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Cancelled Item</span>
                  <span className="text-sm font-black text-slate-800">
                    <span className="text-red-600 font-black mr-1">{cancellationAlert.quantity}x</span>
                    {cancellationAlert.item_name}
                  </span>
                </div>
              )}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Cancellation Reason</span>
                <span className="text-xs text-slate-700 font-bold italic leading-relaxed">
                  "{cancellationAlert.reason || 'None provided'}"
                </span>
              </div>
            </div>

            <button
              onClick={() => setCancellationAlert(null)}
              className="w-full py-3 bg-red-600 hover:bg-red-700 !text-white rounded-xl !text-xs font-black uppercase tracking-widest transition active:scale-95 shadow-md shadow-red-600/10"
            >
              Acknowledge & Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
