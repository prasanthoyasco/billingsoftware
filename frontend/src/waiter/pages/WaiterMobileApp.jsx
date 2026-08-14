import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft, Search, Plus, Minus, Send, UserCheck, ShieldAlert,
  LogOut, Coffee, ShoppingCart, PlusCircle, Sparkles, X,
  FolderOpen, Soup, UtensilsCrossed, Cake, Flame,
  Candy,
  Ban,
  Milk,
  Snowflake,
  Binary,
  RefreshCw,
} from 'lucide-react';
import SeatingLayoutMap from '../components/SeatingLayoutMap.jsx';
import api, { BASE_API } from '../../api/api.js';
import { message } from 'antd';


export default function WaiterMobileApp() {
  const navigate = useNavigate();
  const [activeUser, setActiveUser] = useState(null);

  // Loading states
  const [initialLoading, setInitialLoading] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [kotSubmitting, setKotSubmitting] = useState(false);
  const [connectionError, setConnectionError] = useState(false);

  // Dashboard view states
  const [currentView, setCurrentView] = useState('tables'); // 'tables' | 'order'
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [activeOrder, setActiveOrder] = useState(null);

  // Order Catalogue states
  const [items, setItems] = useState([]);
  const [cart, setCart] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState('text'); // 'text' | 'numeric'
  const [courseType, setCourseType] = useState('Starters'); // 'Starters' | 'Main Course' | 'Desserts'
  const [itemNotes, setItemNotes] = useState({});
  const [showCustomInput, setShowCustomInput] = useState({});
  const [showCartOnMobile, setShowCartOnMobile] = useState(false);

  // Cancellation state
  const [cancellingItem, setCancellingItem] = useState(null);
  const [cancellingOrder, setCancellingOrder] = useState(null);
  const [cancelQty, setCancelQty] = useState(1);
  const [cancelReason, setCancelReason] = useState('');
  const [managerPin, setManagerPin] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isEntireOrderCancel, setIsEntireOrderCancel] = useState(false);


  const modifierPresets = [
    {
      key: 'SPICY',
      label: 'Spicy',
      icon: Flame,
    },
    {
      key: 'EXTRA_SPICY',
      label: 'Extra Spicy',
      icon: Flame,
    },
    {
      key: 'LESS_SUGAR',
      label: 'Less Sugar',
      icon: Candy,
    },
    {
      key: 'NO_SUGAR',
      label: 'No Sugar',
      icon: Ban,
    },
    {
      key: 'NO_ONION_GARLIC',
      label: 'No Onion/Garlic',
      icon: Ban,
    },
    {
      key: 'EXTRA_MILK',
      label: 'Extra Milk',
      icon: Milk,
    },
    {
      key: 'EXTRA_ICE',
      label: 'Extra Ice',
      icon: Snowflake,
    },
  ];

  // Helper to generate UUID v4
  const generateUUID = () => {
    if (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  // 1. Session verification on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (!storedToken) {
      handleLogoutRedirect();
      return;
    }

    const verifySession = async () => {
      setInitialLoading(true);
      try {
        const res = await api.get('/user/me');
        const user = res.data?.data || res.data;
        const roleObj = user?.role || user?.Role || {};
        const roleName = typeof roleObj === 'string'
          ? roleObj
          : (roleObj.role_name || roleObj.name || user?.role_name || '');
        const role = roleName.toLowerCase();
        if (!role.includes('waiter') && !role.includes('admin') && !role.includes('staff')) {
          message.error('Access Denied: Only Waiters or Staff are allowed.');
          handleLogoutRedirect();
          return;
        }
        setActiveUser(user);
        localStorage.setItem('user', JSON.stringify(user));
        await fetchInitialData();
      } catch (e) {
        console.error('Session verification failed:', e);
        handleLogoutRedirect();
      } finally {
        setInitialLoading(false);
      }
    };

    verifySession();
  }, []);

  const handleLogoutRedirect = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    message.error('Session expired. Please log in again.');
    navigate('/waiter-login');
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    message.success('Shift ended successfully.');
    navigate('/waiter-login');
  };

  const fetchInitialData = async () => {
    setInitialLoading(true);
    setConnectionError(false);
    try {
      const [tRes, iRes] = await Promise.all([
        api.get('/tables'),
        api.get('/product/product')
      ]);

      setTables(tRes.data?.data || tRes.data || []);
      setItems(iRes.data?.data || iRes.data || []);
    } catch (err) {
      console.error('Failed to load data:', err);
      setConnectionError(true);
      message.error('Unable to connect to the billing server. Please check your connection.');
    } finally {
      setInitialLoading(false);
    }
  };

  const handleSelectTable = async (table) => {
    if (orderLoading || initialLoading) return;
    setSelectedTable(table);
    setCart([]);
    setItemNotes({});
    setShowCustomInput({});
    setActiveOrder(null);
    setCurrentView('order');
    setShowCartOnMobile(table.status === 'Occupied' || table.status === 'Billing');

    if (table.status === 'Occupied' || table.status === 'Billing') {
      setOrderLoading(true);
      try {
        const res = await api.get('/orders', {
          params: {
            table_id: table.id,
            status: 'Draft,Confirmed,Preparing,Ready,Served,Billing'
          }
        });
        const activeOrders = res?.data?.data || res?.data || [];
        if (activeOrders.length > 0) {
          setActiveOrder(activeOrders[0]);
          message.success(`Running KOT found for ${table.table_number}`);
        }
      } catch (err) {
        console.error('Failed to load active orders:', err);
        message.error('Failed to load running KOT for this table.');
      } finally {
        setOrderLoading(false);
      }
    }
  };

  // Cart operations (always adds a new unique cart line for distinct modifiers)
  const addToCart = (product) => {
    const existingIndex = cart.findIndex(c => c.id === product.id);
    if (existingIndex > -1) {
      setCart(prev => prev.map((item, idx) =>
        idx === existingIndex ? { ...item, qty: item.qty + 1 } : item
      ));
    } else {
      const cartLineId = `${product.id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      setCart(prev => [
        ...prev,
        {
          cartLineId,
          id: product.id,
          name: product.product_name,
          price: parseFloat(product.selling_price || product.unit_price || 0),
          category: product.category_name || 'Item',
          qty: 1
        }
      ]);
    }
  };

  const updateQty = (cartLineId, delta) => {
    setCart(prev => prev.map(p => p.cartLineId === cartLineId ? { ...p, qty: Math.max(1, p.qty + delta) } : p));
  };

  const removeFromCart = (cartLineId) => {
    setCart(prev => prev.filter(p => p.cartLineId !== cartLineId));
  };

  // Toggle modifier tag on item notes
  const toggleModifierPreset = (cartLineId, preset) => {
    setItemNotes(prev => {
      const current = prev[cartLineId] || '';
      let next = current;
      if (current.includes(preset)) {
        // Remove preset from note
        next = current
          .replace(preset, '')
          .replace(/,\s*,/g, ',')
          .replace(/^,\s*/, '')
          .replace(/,\s*$/, '')
          .trim();
      } else {
        // Append preset to note
        next = current ? `${current}, ${preset}` : preset;
      }
      return { ...prev, [cartLineId]: next };
    });
  };

  // KOT dispatcher with idempotency-key injection
  const handleFireKOT = async () => {
    if (cart.length === 0) {
      message.warning('Cart is empty. Add some food items first.');
      return;
    }

    setKotSubmitting(true);
    try {
      const itemsPayload = cart.map(c => ({
        product_id: c.id,
        quantity: c.qty,
        modifiers: itemNotes[c.cartLineId] ? [itemNotes[c.cartLineId]] : []
      }));

      const headers = { 'Idempotency-Key': generateUUID() };

      if (activeOrder) {
        // Append items to existing running order
        await api.post(`/orders/${activeOrder.id}/items`, { items: itemsPayload }, { headers });
        message.success(`KOT appended successfully to ${selectedTable.table_number}!`);
      } else {
        // Create new KOT order
        const orderPayload = {
          table_id: selectedTable.id,
          type: 'DineIn',
          notes: `Fire Phase: ${courseType}`,
          items: itemsPayload
        };
        await api.post('/orders', orderPayload, { headers });
        message.success(`New KOT fired successfully for ${selectedTable.table_number}!`);
      }

      await fetchInitialData();
      setCurrentView('tables');
      setShowCartOnMobile(false);
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || 'Failed to submit KOT. Please check network connections.';
      message.error(errMsg);
    } finally {
      setKotSubmitting(false);
    }
  };

  const initiateItemCancellation = (item) => {
    setCancellingItem(item);
    setCancellingOrder(null);
    setCancelQty(1);
    setCancelReason('');
    setManagerPin('');
    setIsEntireOrderCancel(false);
    setShowCancelModal(true);
  };

  const initiateOrderCancellation = (order) => {
    setCancellingOrder(order);
    setCancellingItem(null);
    setCancelQty(1);
    setCancelReason('');
    setManagerPin('');
    setIsEntireOrderCancel(true);
    setShowCancelModal(true);
  };

  const handleCancelSubmit = async () => {
    if (isEntireOrderCancel && !cancellingOrder) return;
    if (!isEntireOrderCancel && !cancellingItem) return;

    if (!isEntireOrderCancel && (cancelQty <= 0 || cancelQty > cancellingItem.quantity)) {
      message.error(`Quantity must be between 1 and ${cancellingItem.quantity}`);
      return;
    }
    if (!cancelReason.trim()) {
      message.error('Please enter a reason for cancellation');
      return;
    }

    // Determine if PIN is required
    let needsPin = false;
    if (isEntireOrderCancel) {
      needsPin = cancellingOrder.items?.some(i => i.preparation_status === 'Cooking' || i.preparation_status === 'Ready') || false;
    } else {
      needsPin = cancellingItem.preparation_status === 'Cooking' || cancellingItem.preparation_status === 'Ready';
    }

    if (needsPin && !managerPin) {
      message.error('Manager PIN is required');
      return;
    }

    setCancelSubmitting(true);
    try {
      if (isEntireOrderCancel) {
        await api.post(`/orders/${cancellingOrder.id}/cancel`, {
          reason: cancelReason,
          manager_pin: needsPin ? managerPin : undefined
        });
        message.success('Order voided successfully');
        setCurrentView('tables');
      } else {
        await api.post(`/orders/items/${cancellingItem.id}/cancel`, {
          quantity: cancelQty,
          reason: cancelReason,
          manager_pin: needsPin ? managerPin : undefined
        });
        message.success('Item cancelled successfully');
        await handleSelectTable(selectedTable);
      }
      setShowCancelModal(false);
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.error || 'Failed to execute cancellation');
    } finally {
      setCancelSubmitting(false);
    }
  };

  // Category Icon Mapper for waitstaff accessibility
  const getCategoryIcon = (name) => {
    const lower = (name || '').toLowerCase();
    if (lower.includes('bev') || lower.includes('drink') || lower.includes('coffee') || lower.includes('tea')) {
      return <Coffee size={14} className="shrink-0" />;
    }
    if (lower.includes('starter') || lower.includes('snack') || lower.includes('soup')) {
      return <Soup size={14} className="shrink-0" />;
    }
    if (lower.includes('sweet') || lower.includes('dessert') || lower.includes('cake') || lower.includes('ice')) {
      return <Cake size={14} className="shrink-0" />;
    }
    if (lower.includes('main') || lower.includes('rice') || lower.includes('roti') || lower.includes('dosa') || lower.includes('bread') || lower.includes('food')) {
      return <UtensilsCrossed size={14} className="shrink-0" />;
    }
    return <Sparkles size={14} className="shrink-0" />;
  };

  // Calculate totals
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  // Categories list
  const categories = Array.from(new Set(items.map(i => i.category_name).filter(Boolean)));

  // Filter products by search and tab
  const filteredItems = items.filter(i => {
    const matchTab = activeTab === 'all' || (i.category_name || '').toLowerCase() === activeTab.toLowerCase();
    const cleanQuery = searchQuery.trim().toLowerCase();
    const matchSearch = !cleanQuery ||
      (i.product_name || '').toLowerCase().includes(cleanQuery) ||
      (i.product_code || '').toLowerCase().includes(cleanQuery);
    return matchTab && matchSearch;
  });

  const appendSearchDigit = (digit) => {
    setSearchQuery(prev => prev + digit);
  };

  const clearSearch = () => {
    setSearchQuery('');
  };

  const backspaceSearch = () => {
    setSearchQuery(prev => prev.slice(0, -1));
  };

  if (connectionError && !initialLoading) {
    return (
      <div className="h-screen w-full bg-[#f8fafc] flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-sm w-full text-center space-y-6 shadow-xl shadow-slate-100">
          <div className="w-16 h-16 mx-auto rounded-full bg-red-50 border border-red-100 flex items-center justify-center">
            <ShieldAlert size={28} className="text-red-600 animate-pulse" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-black text-slate-800">Connection Error</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Unable to connect to the billing server. Please check your network connection and try again.
            </p>
          </div>
          <button
            onClick={fetchInitialData}
            className="w-full py-3 bg-red-600 hover:bg-red-700 !text-white font-black text-xs uppercase tracking-wider rounded-2xl active:scale-95 transition shadow-lg shadow-red-600/10"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (initialLoading || !activeUser) {
    return (
      <div className="h-screen w-full bg-[#f8fafc] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold tracking-wider">Syncing Shift Session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-[#f8fafc] text-slate-800 flex flex-col font-sans overflow-hidden select-none">

      {/* Top Header */}
      <header className="h-14 bg-white border-b border-slate-200/80 px-2 flex items-center justify-between shrink-0 z-20 shadow-sm shadow-slate-100/50">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center">
            <UserCheck size={14} className="text-indigo-600" />
          </div>
          <span className="text-xs font-black text-slate-800">{activeUser.username}</span>
        </div>

        <h2 className="text-[9px] font-black text-slate-600 uppercase tracking-widest !mb-0">
          {currentView === 'tables' ? 'Tables Map' : `Order: ${selectedTable.table_number}`}
        </h2>

        <button
          onClick={logout}
          className="!text-xs !text-red-600 hover:text-red-700 font-bold flex items-center gap-1 border border-red-200 px-2.5 py-1 rounded-xl bg-red-50 hover:bg-red-100 active:scale-95 transition"
        >
          <LogOut size={12} /> Exit Shift
        </button>
      </header>

      {/* Main Operational Window */}
      <div className="flex-1 overflow-hidden flex flex-col relative">

        {currentView === 'tables' ? (
          /* ================= VIEW A: SEATING PLAN ================= */
          <div className="flex-1 overflow-y-auto p-2 space-y-4">
            {/* Status overview cards */}
            <div className="flex justify-between items-center bg-white border border-slate-200/80 p-3 rounded-md shadow-sm">
              <div>
                <p className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Waiter Station</p>
                <p className="text-xs text-slate-700 font-medium mt-0.5">Select a table to take order or view status</p>
              </div>
              <button
                onClick={fetchInitialData}
                disabled={initialLoading}
                className="p-1.5 bg-indigo-600 !text-white hover:bg-indigo-700 disabled:opacity-50 !text-xs font-black uppercase rounded-md active:scale-95 transition shadow-sm flex gap-1"
              >
                <RefreshCw size={16} />
              </button>
            </div>

            {initialLoading ? (
              <div className="h-[200px] flex items-center justify-center text-xs text-slate-400 font-bold">
                Syncing table maps...
              </div>
            ) : (
              <SeatingLayoutMap tables={tables} onSelectTable={handleSelectTable} />
            )}
          </div>
        ) : (
          /* ================= VIEW B: CATLOGUE & DRAFTING ================= */
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row relative">

            {/* Product List Grid Container */}
            <div className={`flex-1 overflow-hidden flex flex-col p-3 gap-3 border-r border-slate-200 ${showCartOnMobile ? 'hidden md:flex' : 'flex'}`}>

              {/* Back & Search tools */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setCurrentView('tables')}
                  className="p-2.5 border border-slate-200 bg-white rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-50 active:scale-95 transition shadow-xs"
                >
                  <ChevronLeft size={16} />
                </button>

                {/* Search query input */}
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Type name or code (e.g. 101)..."
                    className="w-full pl-9 pr-8 border border-slate-200 bg-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-800 placeholder-slate-400 shadow-sm"
                  />
                  {searchQuery && (
                    <button
                      onClick={clearSearch}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Search mode selector for numeric input */}
                <button
                  onClick={() => setSearchMode(prev => prev === 'text' ? 'numeric' : 'text')}
                  className={`p-2.5 border rounded-xl flex items-center justify-center gap-1 active:scale-95 transition text-xs font-bold shadow-xs ${searchMode === 'numeric'
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-600'
                    : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                >
                  <Binary size={16} />
                  <span className="hidden sm:inline">Code Pad</span>
                </button>
              </div>

              {/* Accessible Numeric keypad for search lookup */}
              {searchMode === 'numeric' && (
                <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-2xl shrink-0 flex flex-col gap-2 shadow-xs">
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map(num => (
                      <button
                        key={num}
                        onClick={() => appendSearchDigit(String(num))}
                        className="py-2.5 bg-white border border-slate-200 text-xs font-black text-slate-700 hover:bg-slate-50 active:scale-95 transition rounded-lg shadow-sm"
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[6, 7, 8, 9, 0].map(num => (
                      <button
                        key={num}
                        onClick={() => appendSearchDigit(String(num))}
                        className="py-2.5 bg-white border border-slate-200 text-xs font-black text-slate-700 hover:bg-slate-50 active:scale-95 transition rounded-lg shadow-sm"
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between gap-2 mt-1">
                    <button
                      onClick={clearSearch}
                      className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[10px] font-black text-red-600 rounded-lg shadow-sm"
                    >
                      CLEAR CODE
                    </button>
                    <button
                      onClick={backspaceSearch}
                      className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[10px] font-black text-slate-600 rounded-lg shadow-sm"
                    >
                      DELETE
                    </button>
                  </div>
                </div>
              )}

              {/* Horizontal category tabs */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 shrink-0 scrollbar-none">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3 py-2 rounded-xl !text-[10px] font-black uppercase transition shrink-0 flex items-center gap-1.5 shadow-xs ${activeTab === 'all' ? 'bg-indigo-600 !text-white shadow-md' : 'border border-slate-200 !text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                >
                  <FolderOpen size={14} className="shrink-0" />
                  <span>All Items</span>
                </button>
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setActiveTab(cat)}
                    className={`px-3 py-2 rounded-xl !text-[10px] font-black uppercase transition shrink-0 flex items-center gap-1.5 shadow-xs ${activeTab === cat ? 'bg-indigo-600 !text-white shadow-md' : 'border border-slate-200 !text-slate-600 bg-white hover:bg-slate-50'
                      }`}
                  >
                    {getCategoryIcon(cat)}
                    <span>{cat}</span>
                  </button>
                ))}
              </div>

              {/* Main catalogue catalogue grid */}
              <div className="flex-1 overflow-y-auto min-h-0 pb-16 md:pb-2">
                {filteredItems.length === 0 ? (
                  <div className="h-[200px] flex flex-col items-center justify-center text-slate-400 text-xs font-bold">
                    No matching menu items found.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {filteredItems.map(prod => {
                      const inCartCount = cart.filter(c => c.id === prod.id).reduce((sum, item) => sum + item.qty, 0);
                      const isNonVeg = prod.dietary_preference === 'Non-Veg';

                      return (
                        <div
                          key={prod.id}
                          onClick={() => addToCart(prod)}
                          className={`p-3 rounded-2xl border text-left cursor-pointer transition select-none flex flex-col justify-between h-28 relative shadow-sm ${inCartCount > 0
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-[0_4px_12px_rgba(99,102,241,0.08)] scale-[1]'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:scale-[1]'
                            }`}
                        >
                          {/* Veg/Non-veg visual indicator box */}
                          <div className="absolute top-2 right-2 flex items-center gap-1.5">
                            {prod.product_code && (
                              <span className="text-[9px] font-mono text-slate-500 bg-slate-50 border border-slate-200 px-1 rounded">
                                #{prod.product_code}
                              </span>
                            )}
                            <div className={`w-3.5 h-3.5 border flex items-center justify-center p-0.5 rounded bg-white/5 ${isNonVeg ? 'border-red-500' : 'border-emerald-500'
                              }`}>
                              <div className={`w-1.5 h-1.5 rounded-full ${isNonVeg ? 'bg-red-500' : 'bg-emerald-500'
                                }`} />
                            </div>
                          </div>

                          <h4 className={`font-extrabold text-xs line-clamp-2 leading-snug !mb-0 pr-8 pt-4 ${inCartCount > 0 ? 'text-indigo-900' : 'text-slate-800'}`}>{prod.product_name}</h4>

                          <div className="flex justify-between items-end mt-2">
                            <span className={`font-black text-sm ${inCartCount > 0 ? 'text-indigo-800' : 'text-slate-700'}`}>
                              {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(prod.selling_price || prod.unit_price)}
                            </span>
                            {inCartCount > 0 ? (
                              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center shadow-md shadow-indigo-500/20 animate-scaleIn">
                                {inCartCount}
                              </span>
                            ) : (
                              <PlusCircle size={16} className="text-slate-400 hover:text-indigo-600 transition-colors" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar Cart & Submissions */}
            <div className={`bg-white border-t md:border-t-0 md:border-l border-slate-200 flex flex-col overflow-hidden shrink-0 ${showCartOnMobile ? 'flex flex-1 w-full' : 'hidden md:flex md:w-[340px]'}`}>

              {/* Cart state title */}
              <div className="p-3 border-b border-slate-200 bg-slate-50 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowCartOnMobile(false)}
                    className="md:hidden p-1 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                    Order Slip ({cart.length} new items)
                  </span>
                </div>
                <div className="flex gap-2">
                  {activeOrder && activeOrder.status !== 'Cancelled' && activeOrder.status !== 'Paid' && activeOrder.status !== 'Closed' && (
                    <button 
                      onClick={() => initiateOrderCancellation(activeOrder)} 
                      className="text-[10px] text-red-600 font-black uppercase hover:underline"
                    >
                      Void Order
                    </button>
                  )}
                  {cart.length > 0 && (
                    <button onClick={() => setCart([])} className="text-[10px] text-red-600 font-black uppercase hover:underline">Clear</button>
                  )}
                </div>
              </div>

              {/* Running bill & cart items list */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
                {orderLoading ? (
                  <div className="h-40 flex flex-col items-center justify-center text-slate-400 text-xs font-bold gap-2">
                    <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                    <span>Loading running order...</span>
                  </div>
                ) : (
                  <>
                    {/* 1. SENT ITEMS (KOT READ ONLY LIST) */}
                    {activeOrder && activeOrder.items && activeOrder.items.length > 0 && (
                      <div className="space-y-2.5 mb-4 border-b border-slate-200 pb-3">
                        <div className="flex items-center justify-between text-[10px] font-black text-slate-500 uppercase tracking-widest">
                          <span>Sent to Kitchen</span>
                          <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full text-[8px] font-black">
                            RUNNING KOT
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {activeOrder.items.map(item => (
                            <div key={item.id} className="flex justify-between items-center bg-slate-50/50 border border-slate-100 rounded-xl p-2.5">
                              <div className="flex-1 min-w-0 pr-2">
                                <p className="text-xs font-bold text-slate-700 truncate !mb-0">
                                  {item.product?.product_name || 'Item'}
                                </p>
                                {item.notes && (
                                  <p className="text-[9px] text-slate-400 italic mt-0.5">Note: {item.notes}</p>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-500">Qty: {item.quantity}</span>
                                <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                                  item.preparation_status === 'Ready'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : item.preparation_status === 'Cancelled'
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : 'bg-slate-100 text-slate-600'
                                }`}>
                                  {item.preparation_status || 'Pending'}
                                </span>
                                {item.preparation_status !== 'Served' && item.preparation_status !== 'Cancelled' && (
                                  <button
                                    onClick={() => initiateItemCancellation(item)}
                                    className="p-1 hover:bg-red-50 text-red-500 rounded transition active:scale-90 ml-1"
                                    title="Cancel Item"
                                  >
                                    <X size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 2. DRAFT CART ITEMS (EDITABLE ADDITIONS) */}
                    {cart.length === 0 ? (
                      !activeOrder && (
                        <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center p-4">
                          <ShoppingCart size={28} className="opacity-30 mb-2" />
                          <p className="text-xs font-bold">Cart is empty</p>
                      <p className="text-[10px] text-slate-400">Select items from the catalog to build KOT</p>
                    </div>
                  )
                ) : (
                  <div className="space-y-2.5">
                    {activeOrder && (
                      <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">New Additions</p>
                    )}
                    {cart.map(item => (
                      <div key={item.cartLineId} className="bg-slate-50/50 border border-slate-200 rounded-xl p-3 space-y-2">
                        <div className="flex justify-between items-start">
                          <p className="text-xs font-black text-slate-800 leading-tight truncate flex-1">{item.name}</p>
                          <button onClick={() => removeFromCart(item.cartLineId)} className="!text-red-600 hover:text-red-700 !text-[10px] pl-2 font-bold uppercase">Remove</button>
                        </div>

                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-sm">
                            <button onClick={() => updateQty(item.cartLineId, -1)} className="w-6 h-6 rounded-md flex items-center justify-center !text-slate-500 hover:bg-slate-100 active:scale-90 transition"><Minus size={11} /></button>
                            <span className="w-5 text-center !text-xs font-black !text-slate-800">{item.qty}</span>
                            <button onClick={() => updateQty(item.cartLineId, 1)} className="w-6 h-6 rounded-md flex items-center justify-center !text-slate-500 hover:bg-slate-100 active:scale-90 transition"><Plus size={11} /></button>
                          </div>
                          <span className="text-xs font-black text-slate-800">
                            {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(item.price * item.qty)}
                          </span>
                        </div>

                        {/* Accessibility: Pre-defined Modifier Chips */}
                        <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                          {modifierPresets.map(({ key, label, icon: Icon }) => {
                            const active = (itemNotes[item.cartLineId] || '').includes(key);

                            return (
                              <button
                                key={key}
                                onClick={() => toggleModifierPreset(item.cartLineId, key)}
                                className={`px-2.5 py-1.5 rounded-lg !text-[9px] font-bold border transition shrink-0 flex items-center gap-1.5 shadow-xs ${active
                                  ? 'bg-indigo-50 border-indigo-200 !text-indigo-600'
                                  : 'border-slate-200 bg-white !text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                                  }`}
                              >
                                <Icon size={12} strokeWidth={2.5} />
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Optional Custom note field (Toggled) */}
                        {showCustomInput[item.cartLineId] ? (
                          <input
                            value={itemNotes[item.cartLineId] || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItemNotes(prev => ({ ...prev, [item.cartLineId]: val }));
                            }}
                            placeholder="Or type custom instruction..."
                            className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-[10px] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 placeholder-slate-400 shadow-sm"
                          />
                        ) : (
                          <button
                            onClick={() => setShowCustomInput(prev => ({ ...prev, [item.cartLineId]: true }))}
                            className="!text-[9px] !text-slate-500 hover:text-indigo-600 font-bold uppercase transition flex items-center gap-1"
                          >
                            + Custom Instruction
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                  </>
                )}
              </div>

              {/* Subtotal & Fire triggers */}
              <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3 shrink-0 pb-6">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-500">Additions Subtotal:</span>
                  <span className="font-black text-sm text-slate-800">
                    {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(subtotal)}
                  </span>
                </div>

                {/* Course selecting pills (applicable only for new orders) */}
                {!activeOrder && (
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">Course Phase</label>
                    <div className="grid grid-cols-3 gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-sm">
                      {['Starters', 'Main Course', 'Desserts'].map(course => (
                        <button
                          key={course}
                          onClick={() => setCourseType(course)}
                          className={`py-1 rounded-md !text-[9px] font-black tracking-wider uppercase transition ${courseType === course ? 'bg-indigo-600 !text-white font-semibold shadow-sm' : '!text-slate-500 hover:text-indigo-600'
                            }`}
                        >
                          {course.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Confirmation Fire Button */}
                <button
                  onClick={handleFireKOT}
                  disabled={cart.length === 0 || kotSubmitting || orderLoading}
                  className="w-full py-3 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed !text-white rounded-xl !text-xs font-black uppercase tracking-widest transition active:scale-95 flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/20"
                >
                  {kotSubmitting ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Send size={13} />
                      <span>{activeOrder ? 'Append KOT to Table' : 'Fire KOT to Kitchen'}</span>
                    </>
                  )}
                </button>
              </div>

            </div>

            {/* Floating Bottom Cart Bar for Mobile */}
            {!showCartOnMobile && (cart.length > 0 || (activeOrder && activeOrder.items && activeOrder.items.length > 0)) && (
              <div className="md:hidden fixed bottom-4 left-4 right-4 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-md p-2 flex items-center justify-between shadow-lg shadow-indigo-600/30 z-30 animate-slideUp">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-100">
                    {activeOrder ? 'Running KOT + Additions' : 'Draft Order'}
                  </span>
                  <span className="text-xs font-black">
                    {activeOrder ? (
                      cart.length > 0 ? (
                        `${cart.length} new + ${activeOrder.items.reduce((sum, item) => sum + item.quantity, 0)} sent • Total: ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
                          subtotal + activeOrder.items.reduce((sum, item) => sum + (parseFloat(item.unit_price || 0) * item.quantity), 0)
                        )}`
                      ) : (
                        `${activeOrder.items.reduce((sum, item) => sum + item.quantity, 0)} item(s) sent • Total: ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
                          activeOrder.items.reduce((sum, item) => sum + (parseFloat(item.unit_price || 0) * item.quantity), 0)
                        )}`
                      )
                    ) : (
                      `${cart.length} item${cart.length !== 1 ? 's' : ''} • ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(subtotal)}`
                    )}
                  </span>
                </div>
                <button
                  onClick={() => setShowCartOnMobile(true)}
                  className="bg-white !text-indigo-600 !hover:bg-slate-50 px-2 py-2 rounded-md !text-xs font-black uppercase tracking-wider transition active:scale-95 flex items-center gap-1.5 shadow-sm"
                >
                  Order Slip
                  <ShoppingCart size={13} />
                </button>
              </div>
            )}

          {/* Cancellation Modal Overlay */}
          {showCancelModal && (cancellingItem || cancellingOrder) && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
              <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-[340px] p-5 shadow-2xl flex flex-col gap-4 animate-scaleIn">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide">
                      {isEntireOrderCancel ? 'Void Entire Order' : 'Cancel Order Item'}
                    </h3>
                    <p className="text-[10px] text-slate-500 font-bold mt-0.5">
                      {isEntireOrderCancel 
                        ? `Order: ${cancellingOrder.order_number} (${selectedTable?.table_number || 'Table'})` 
                        : (cancellingItem.product?.product_name || 'Item')
                      }
                    </p>
                  </div>
                  <button 
                    onClick={() => setShowCancelModal(false)}
                    className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 active:scale-95 transition"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-3.5 text-left">
                  {/* Status Indicator */}
                  {!isEntireOrderCancel && (
                    <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Current Status</span>
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                        cancellingItem.preparation_status === 'Cooking' 
                          ? 'bg-amber-50 text-amber-700 border border-amber-200' 
                          : cancellingItem.preparation_status === 'Ready'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}>
                        {cancellingItem.preparation_status}
                      </span>
                    </div>
                  )}

                  {/* Quantity input (if qty > 1 and it's item cancel) */}
                  {!isEntireOrderCancel && cancellingItem.quantity > 1 && (
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Qty to Cancel</label>
                      <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200">
                        <button 
                          type="button"
                          onClick={() => setCancelQty(prev => Math.max(1, prev - 1))}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500 active:scale-90 transition font-bold"
                        >
                          -
                        </button>
                        <span className="flex-1 text-center font-black text-xs text-slate-800">{cancelQty} / {cancellingItem.quantity}</span>
                        <button 
                          type="button"
                          onClick={() => setCancelQty(prev => Math.min(cancellingItem.quantity, prev + 1))}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500 active:scale-90 transition font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Reason input */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Reason for Cancel</label>
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={e => setCancelReason(e.target.value)}
                      placeholder="e.g. Changed mind, ordered by mistake..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-800 placeholder-slate-400 shadow-sm"
                    />
                  </div>

                  {/* Manager PIN input (if any item is Cooking or Ready) */}
                  {((!isEntireOrderCancel && (cancellingItem.preparation_status === 'Cooking' || cancellingItem.preparation_status === 'Ready')) ||
                    (isEntireOrderCancel && cancellingOrder.items?.some(i => i.preparation_status === 'Cooking' || i.preparation_status === 'Ready'))) && (
                    <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-1.5 text-amber-600 bg-amber-50 border border-amber-100 p-2 rounded-lg mb-1">
                        <ShieldAlert size={14} className="shrink-0" />
                        <span className="text-[9px] font-bold">Manager authorization required (Item(s) currently being prepared)</span>
                      </div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Manager Passcode (PIN)</label>
                      <input
                        type="password"
                        maxLength={4}
                        value={managerPin}
                        onChange={e => setManagerPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 4-digit PIN..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-800 placeholder-slate-400 text-center font-bold tracking-widest shadow-sm"
                      />
                    </div>
                  )}
                </div>

                {/* Buttons */}
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowCancelModal(false)}
                    className="flex-1 py-2.5 border border-slate-200 text-slate-500 rounded-xl text-xs font-bold hover:bg-slate-50 active:scale-95 transition"
                  >
                    Go Back
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelSubmit}
                    disabled={cancelSubmitting}
                    className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-wider active:scale-95 transition flex items-center justify-center gap-1.5 shadow-md shadow-red-600/20 disabled:opacity-50"
                  >
                    {cancelSubmitting ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      'Confirm Void'
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
          </div>
        )}
      </div>

    </div>
  );
}
