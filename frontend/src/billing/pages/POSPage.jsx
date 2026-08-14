import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import {
  Search, Trash2, X, ArrowLeft, ArrowRight, User, Phone, ChevronDown, MessageCircle,
  Plus, Minus, Clipboard, Check, ShoppingBag, Landmark, HelpCircle, Utensils,
  Bike, FileText, Printer, CircleCheck, TriangleAlert, Building2, Monitor
} from "lucide-react";
import { message, Select } from "antd";
import productService from "../../Product/services/productService.js";
import customerService from "../../customer/service/customerService.js";
import billingService from "../service/billingService.js";
import api from "../../api/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import dayjs from "dayjs";

const fmt = (v) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(v || 0);

// Product type colors adapted for a Sweet Shop / Cafe
const typeColor = (type) => {
  const t = (type || "").toLowerCase();
  if (t.includes("sweet")) return "bg-pink-100 text-pink-700 border-pink-200";
  if (t.includes("snack")) return "bg-orange-100 text-orange-700 border-orange-200";
  if (t.includes("tea") || t.includes("coffee") || t.includes("beverage")) return "bg-yellow-100 text-yellow-700 border-yellow-200";
  return "bg-blue-100 text-blue-700 border-blue-200";
};

const getStockImage = (categoryName, productName) => {
  const cat = (categoryName || "").toLowerCase();
  const prod = (productName || "").toLowerCase();

  if (prod.includes("milk")) {
    return "https://organicmandya.com/cdn/shop/articles/generated-image38.jpg?v=1782296041&width=1600";
  }
  if (cat.includes("beverage") || prod.includes("coffee") || prod.includes("tea")) {
    return "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=120&auto=format&fit=crop&q=60";
  }
  if (cat.includes("bakery") || prod.includes("bread") || prod.includes("bun") || prod.includes("cake")) {
    return "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=120&auto=format&fit=crop&q=60";
  }
  if (prod.includes("mixture")) {
    return "https://floristchennai.com/cdn/shop/files/Bombay_mixture.jpg?v=1723985189";
  }
  if (cat.includes("snack") || prod.includes("samosa") || prod.includes("chips")) {
    return "https://images.unsplash.com/photo-1599490659213-e2b9527ec087?w=120&auto=format&fit=crop&q=60";
  }
  if (cat.includes("sweet") || prod.includes("laddu") || prod.includes("halwa") || prod.includes("jalebi")) {
    return "https://images.unsplash.com/photo-1589119908995-c6800ffbc36b?w=120&auto=format&fit=crop&q=60";
  }
  return "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=120&auto=format&fit=crop&q=60";
};

export default function POSPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  const isEdit = Boolean(editId);
  const billingUserName = user?.username || user?.name || "Admin";
  const billingUserRole = user?.role?.role_name || user?.role_name || "Cashier";

  // POS theme toggle state
  const [posTheme, setPosTheme] = useState("dining"); // 'classic' | 'dining'

  // Items catalogue
  const [allItems, setAllItems] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [itemSearch, setItemSearch] = useState("");
  const [loading, setLoading] = useState(false);

  // Cart
  const [cart, setCart] = useState([]);

  // Customer Lookups
  const [customer, setCustomer] = useState(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [suggestions, setSuggestions] = useState([]);

  // Payment/Checkout states
  const [saving, setSaving] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [saleStatus, setSaleStatus] = useState("paid");
  const [paidAmount, setPaidAmount] = useState("");

  // Split payment modal (Classic POS)
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [splitCash, setSplitCash] = useState("");
  const [splitUPI, setSplitUPI] = useState("");

  // Dining Mode states
  const [diningType, setDiningType] = useState("Dine In");
  const [tableNo, setTableNo] = useState("Table 1");
  const [selectedBrand, setSelectedBrand] = useState("All Brands");
  const [itemNotes, setItemNotes] = useState({});
  const [showNotesInput, setShowNotesInput] = useState({});
  const [showDiningPaymentModal, setShowDiningPaymentModal] = useState(false);
  const [nextOrderNo, setNextOrderNo] = useState("20");

  const [keypadInput, setKeypadInput] = useState("0.00");
  const [showTableSelect, setShowTableSelect] = useState(false);
  const [operationsSummary, setOperationsSummary] = useState({
    kitchen: { ready: 0, cooking: 0, delayed: 0, avgPrepTime: "--:--" },
    pending: { draftBills: 0, kotPending: 0, paymentPending: 0 }
  });

  const searchInputRef = useRef(null);
  const customerInputRef = useRef(null);
  const recentScrollRef = useRef(null);

  const handleKeypadPress = (val) => {
    if (val === "clear" || val === "x") {
      setKeypadInput("0.00");
    } else if (val === "back" || val === "delete") {
      setKeypadInput(prev => {
        if (prev.length <= 1 || prev === "0.00") return "0.00";
        return prev.slice(0, -1);
      });
    } else {
      setKeypadInput(prev => {
        if (prev === "0.00") {
          if (val === ".") return "0.";
          return val;
        }
        if (val === "." && prev.includes(".")) return prev;
        return prev + val;
      });
    }
  };

  const handleKeypadEnter = () => {
    if (cart.length === 0) return;
    const paidAmt = parseFloat(keypadInput) || total;
    setPaidAmount(String(paidAmt));
    handleCheckout('cash', null, 'paid');
  };

  // Bind keydown events for instant shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "F3") {
        e.preventDefault();
        customerInputRef.current?.focus();
      } else if (e.key === "F5") {
        e.preventDefault();
        if (cart.length > 0) {
          handleCheckout('cash', null, 'paid');
        }
      } else if (e.key === "F6") {
        e.preventDefault();
        if (cart.length > 0) {
          setSplitCash("");
          setSplitUPI("");
          setShowSplitModal(true);
        }
      } else if (e.key === "F7") {
        e.preventDefault();
        if (cart.length > 0) {
          handleCheckout('cash', null, 'pending');
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setCart([]);
        clearCustomer();
        setItemSearch("");
        setKeypadInput("0.00");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cart, customerPhone, customerName, keypadInput]);

  // Load next order number dynamically based on existing bills count
  useEffect(() => {
    if (isEdit) return;
    billingService.getAll({ limit: 100 })
      .then(res => {
        const bills = res?.data?.data || res?.data || [];
        const nextNum = bills.length + 1;
        setNextOrderNo(String(nextNum));
      })
      .catch(() => {
        setNextOrderNo("20");
      });
  }, [isEdit]);

  useEffect(() => {
    let cancelled = false;

    const fetchOperationsSummary = async () => {
      try {
        const branchId = localStorage.getItem("selectedBranchId");
        const params = branchId && branchId !== "all" ? { branch_id: branchId } : {};
        const res = await api.get("/orders/operations-summary", { params });
        const summary = res?.data?.data || res?.data || {};

        if (!cancelled) {
          setOperationsSummary({
            kitchen: {
              ready: summary.kitchen?.ready ?? 0,
              cooking: summary.kitchen?.cooking ?? 0,
              delayed: summary.kitchen?.delayed ?? 0,
              avgPrepTime: summary.kitchen?.avgPrepTime || "--:--"
            },
            pending: {
              draftBills: summary.pending?.draftBills ?? 0,
              kotPending: summary.pending?.kotPending ?? 0,
              paymentPending: summary.pending?.paymentPending ?? 0
            }
          });
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("Failed to load POS operations summary", err);
        }
      }
    };

    fetchOperationsSummary();
    const intervalId = window.setInterval(fetchOperationsSummary, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  // Load products list
  useEffect(() => {
    setLoading(true);
    productService.getAll({ limit: 500 })
      .then(res => {
        const data = res?.data?.data || res?.data || [];
        setAllItems(Array.isArray(data) ? data : []);
      })
      .catch(() => message.error("Failed to load products"))
      .finally(() => setLoading(false));
  }, []);

  // Pre-fill existing sale if editing
  useEffect(() => {
    if (!editId) return;
    billingService.getById(editId)
      .then(res => {
        const sale = res?.data?.data ?? res?.data ?? res;
        if (!sale) return;
        setCustomerName(sale.customer_name || "");
        setCustomerPhone(sale.customer_phone || "");
        setNotes(sale.notes || "");
        setPaymentMethod(sale.payment_method || "cash");
        setSaleStatus(sale.status || "paid");
        if (sale.counter_no) {
          // Reverse map counter_no to tableNo
          const tableMap = {
            "Counter 1": "Table 1",
            "Counter 2": "Table 2",
            "Counter 3": "Table 3",
            "Counter 4": "Table 4",
            "Counter 5": "Table 5"
          };
          setTableNo(tableMap[sale.counter_no] || "Table 1");
        }
        if (Array.isArray(sale.items)) {
          setCart(sale.items.map(i => {
            const product = i.product || {};
            return {
              id: i.product_id || product.id,
              name: i.product_name || product.product_name || "Item",
              type: i.category_name || product.category_name || "Item",
              image_url: product.image_url || i.image_url || "",
              price: parseFloat(i.unit_price ?? i.price ?? product.selling_price ?? 0),
              qty: Number(i.quantity ?? i.qty ?? 1),
              tax_rate: parseFloat(i.tax_percentage ?? i.tax_rate ?? product.tax_percentage ?? 0),
              _sale_item_id: i.id,
            };
          }).filter(item => item.id));
        }
      })
      .catch(() => message.error("Failed to load bill"));
  }, [editId]);

  // Search customer suggestions
  const handlePhoneChange = async (e) => {
    const val = e.target.value;
    setCustomerPhone(val);
    if (customer && customer.phone !== val) {
      setCustomer(null);
    }
    if (val.trim().length >= 2) {
      try {
        const res = await customerService.getAllCustomers({ search: val, limit: 5 });
        const rows = res?.data?.data ?? res?.data ?? [];
        const list = Array.isArray(rows) ? rows : rows?.data ?? [];
        setSuggestions(list);
      } catch {
        setSuggestions([]);
      }
    } else {
      setSuggestions([]);
    }
  };

  const handleSelectCustomer = (cust) => {
    setCustomer(cust);
    setCustomerPhone(cust.customer_phone || cust.phone || "");
    setCustomerName(cust.customer_name || cust.name || `${cust.first_name || ""} ${cust.last_name || ""}`.trim());
    setSuggestions([]);
  };

  const clearCustomer = () => {
    setCustomer(null);
    setCustomerPhone("");
    setCustomerName("");
    setNotes("");
    setPaidAmount("");
  };

  // Cart actions
  const addToCart = (item) => {
    setCart(prev => {
      const exist = prev.find(p => p.id === item.id);
      if (exist) return prev.map(p => p.id === item.id ? { ...p, qty: p.qty + 1 } : p);
      const taxRate = parseFloat((item.tax_percentage || "0").toString().replace("%", "")) || 0;
      return [...prev, {
        id: item.id,
        name: item.product_name,
        price: parseFloat(item.selling_price || item.unit_price || 0),
        type: item.category_name || "Item",
        image_url: item.image_url,
        qty: 1,
        tax_rate: taxRate
      }];
    });
  };

  const updateQty = (id, delta) => setCart(prev => prev.map(p => p.id === id ? { ...p, qty: Math.max(1, p.qty + delta) } : p));
  const removeItem = (id) => setCart(prev => prev.filter(p => p.id !== id));

  // Compute cart numbers
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const tax = cart.reduce((s, i) => s + (i.price * i.qty) * (i.tax_rate / 100), 0);
  const total = subtotal + tax;

  // Horizontal dynamic categories list
  const dbCategories = Array.from(new Set(allItems.map(i => i.category_name).filter(Boolean)));

  const filteredItems = allItems.filter(item => {
    const matchTab = activeTab === "all" || (item.category_name || "").toLowerCase() === activeTab.toLowerCase();
    const matchSearch = (item.product_name || "").toLowerCase().includes(itemSearch.toLowerCase()) || (item.product_code || "").toLowerCase().includes(itemSearch.toLowerCase());
    return matchTab && matchSearch;
  });

  const mapTableToCounter = (table) => {
    switch (table) {
      case "Table 1": return "Counter 1";
      case "Table 2": return "Counter 2";
      case "Table 3": return "Counter 3";
      case "Table 4": return "Counter 4";
      case "Table 5": return "Counter 5";
      default: return "Counter 1";
    }
  };

  // General Checkout
  const handleCheckout = async (method, paymentDetails = null, forcedStatus = null) => {
    if (cart.length === 0) { message.warning("Cart is empty"); return; }

    const paid = paidAmount.trim() !== "" ? parseFloat(paidAmount) : total;
    const due = Math.max(total - paid, 0);
    const isPartial = paid > 0 && paid < total;
    const autoStatus = paid <= 0 ? "pending" : isPartial ? "partially_paid" : "paid";

    const finalStatus = forcedStatus || (isEdit ? saleStatus : autoStatus);

    // Serialize cart individual item notes into main notes field
    const itemNotesString = cart.map(item => {
      const itemNote = itemNotes[item.id];
      return itemNote ? `${item.name}: ${itemNote}` : null;
    }).filter(Boolean).join(" | ");

    const serializedNotes = [
      notes,
      itemNotesString ? `[Item Notes] ${itemNotesString}` : null
    ].filter(Boolean).join(" - ");

    setSaving(true);
    try {
      const payload = {
        customer_name: customerName || "Walk-in Customer",
        customer_phone: customerPhone.trim() !== "" ? customerPhone : "9999999999",
        type: "Casier Billing",
        counter_no: mapTableToCounter(tableNo),
        billing_date: new Date().toISOString(),
        subtotal_amount: subtotal,
        tax_amount: tax,
        discount_amount: 0,
        total_amount: total,
        paid_amount: finalStatus === 'paid' ? total : (finalStatus === 'pending' ? 0 : paid),
        due_amount: finalStatus === 'paid' ? 0 : (finalStatus === 'pending' ? total : due),
        payment_method: method === "upi" ? "UPI Normal Account" : method === "card" ? "credit_card" : method,
        payment_details: paymentDetails,
        status: finalStatus,
        notes: serializedNotes || null,
        items: cart.map(item => ({
          product_id: item.id,
          product_name: item.name,
          quantity: item.qty,
          unit_price: item.price,
          discount_amount: 0,
          tax_percentage: item.tax_rate,
          tax_amount: (item.price * item.qty) * (item.tax_rate / 100),
          total_price: (item.price * item.qty) * (1 + item.tax_rate / 100),
        })),
      };

      let result;
      if (isEdit) {
        result = await billingService.update(editId, payload);
        message.success("Sale updated!");
      } else {
        result = await billingService.create(payload);
        message.success("Sale completed!");
      }
      const sale = result?.data?.data ?? result?.data ?? result;
      setCart([]);
      setItemNotes({});
      setShowNotesInput({});
      clearCustomer();
      navigate(`/billing/customer-copy/${sale.id}?print=1`);
    } catch (err) {
      message.error(err?.response?.data?.message || err?.message || "Failed to save sale");
    } finally { setSaving(false); }
  };

  const handleSplitSubmit = () => {
    const cashAmt = parseFloat(splitCash) || 0;
    const upiAmt = parseFloat(splitUPI) || 0;

    const paymentDetails = [];
    if (cashAmt > 0) paymentDetails.push({ method: 'cash', amount: cashAmt });
    if (upiAmt > 0) paymentDetails.push({ method: 'UPI Normal Account', amount: upiAmt });

    handleCheckout('split', paymentDetails, 'paid');
    setShowSplitModal(false);
  };

  // Master pixel-perfect POS layout rendering
  return (
    <div className="h-screen w-full bg-[#FAFAFB] flex flex-col overflow-hidden text-slate-800 antialiased select-none font-sans">

      {/* 1. TOP HEADER */}
      <header className="ml-[320px] h-[52px] bg-white border-b border-[#E8EAF0] px-6 flex items-center justify-between shrink-0 sticky top-0 z-[40]">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-slate-900 tracking-tight !mb-0">Point of Sale</h1>
          <span className="flex items-center gap-1.5 bg-[#E6F4EA] text-[#137333] text-xs font-bold px-2.5 py-1 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-[#137333]"></span>
            Online
          </span>
        </div>

        {/* Keyboard Shortcuts Navigation Bar */}
        <div className="hidden md:flex items-center gap-3">
          <button
            onClick={() => searchInputRef.current?.focus()}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#E8EAF0] rounded-md !text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            <span className="text-[#F97316] font-bold">F2</span> Search
          </button>
          <button
            onClick={() => customerInputRef.current?.focus()}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#E8EAF0] rounded-md !text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            <span className="text-[#F97316] font-bold">F3</span> Customer
          </button>
          <button
            onClick={() => handleCheckout('cash', null, 'pending')}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#E8EAF0] rounded-md !text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            <span className="text-[#F97316] font-bold">F7</span> KOT
          </button>
          <button
            onClick={() => handleCheckout('cash', null, 'paid')}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#E8EAF0] rounded-md !text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            <span className="text-[#F97316] font-bold">F5</span> Pay
          </button>
          <button
            onClick={() => message.info("Help Center - F1")}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[#E8EAF0] rounded-md !text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            <span className="text-[#F97316] font-bold">F1</span> Help
          </button>
        </div>

        {/* User Account Info */}
        <div className="flex items-center gap-3 border-l border-[#E8EAF0] pl-6">
          <img
            src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=60"
            alt="Avatar"
            className="w-8 h-8 rounded-full object-cover border border-slate-100"
          />
          <div className="text-left leading-none">
            <p className="text-sm font-bold text-slate-800 !mb-0">Admin</p>
            <span className="text-[11px] text-slate-400 font-medium">Cashier</span>
          </div>
        </div>
      </header>

      {/* Main Split Layout */}
      <div className="flex flex-1 h-[calc(100vh-52px)] pl-[320px] overflow-hidden min-h-0 relative">

        {/* 2. LEFT SIDEBAR */}
        <aside className="fixed left-0 top-0 z-[60] w-[320px] h-screen min-h-0 bg-[#FFF8F2] border-r border-[#E8EAF0] flex flex-col shrink-0 overflow-hidden">


          <div className="flex-1 overflow-y-auto scrollbar-thin px-4 pt-4 pb-16 space-y-4 min-h-0 select-none">

            {/* Order Type Buttons */}
            <div className="space-y-2">
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-wide block">Order Type</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'Dine In', label: 'Dine In', icon: Utensils },
                  { id: 'Take Away', label: 'Take Away', icon: ShoppingBag },
                  { id: 'Delivery', label: 'Delivery', icon: Bike }
                ].map(type => {
                  const Icon = type.icon;
                  const isActive = diningType === type.id;
                  return (
                    <button
                      key={type.id}
                      onClick={() => setDiningType(type.id)}
                      className={`h-[55px] rounded-lg flex flex-col items-center justify-center gap-1.5 transition border ${isActive ? "bg-[#F85A00] border-[#F85A00] !text-white shadow-md shadow-orange-500/20" : "bg-white border-[#E2E6EF] text-slate-900 hover:border-orange-200 hover:bg-orange-50/30"
                        }`}
                    >
                      <Icon size={20} strokeWidth={2.2} />
                      <span className="text-[11px] font-black whitespace-nowrap">{type.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Table Card */}
            <div className="space-y-2 relative">
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-wide block">Table</span>
              <div
                onClick={() => setShowTableSelect(!showTableSelect)}
                className="border border-orange-200 bg-white rounded-lg px-3.5 py-2 flex items-center justify-between cursor-pointer hover:bg-orange-50/30 transition shadow-sm shadow-orange-100/20"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md bg-[#F85A00] flex items-center justify-center text-white">
                    <Utensils size={17} />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-black text-slate-900 !mb-0">{tableNo}</p>
                    <span className="text-[10px] text-slate-400 font-semibold">4 Seater • 12m</span>
                  </div>
                </div>
                <ChevronDown size={18} className="text-[#F85A00]" />
              </div>

              {/* Table Selector Overlay Popup */}
              {showTableSelect && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-orange-100 rounded-lg shadow-xl z-50 p-2 space-y-1">
                  {["Table 1", "Table 2", "Table 3", "Table 4", "Table 5"].map(t => (
                    <div
                      key={t}
                      onClick={() => {
                        setTableNo(t);
                        setShowTableSelect(false);
                      }}
                      className="px-3 py-2 rounded-md hover:bg-orange-50 text-xs font-bold text-slate-600 cursor-pointer transition flex items-center justify-between"
                    >
                      <span>{t}</span>
                      {tableNo === t && <Check size={12} className="text-[#F97316]" />}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Cash Denomination buttons */}
            {/* <div className="space-y-2">
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-wide block">Quick Cash</span>
              <div className="grid grid-cols-3 gap-2">
                {[100, 200, 500, 1000, 2000].map(amt => (
                  <button
                    key={amt}
                    onClick={() => handleDenomination(amt)}
                    className="h-10 border border-[#E2E6EF] !bg-white text-slate-900 font-black !text-sm rounded-md hover:border-orange-200 hover:bg-orange-50/30 transition active:scale-95"
                  >
                    ₹{amt}
                  </button>
                ))}
                <button
                  onClick={() => {
                    const custom = prompt("Enter custom paid cash amount:");
                    if (custom) setKeypadInput(parseFloat(custom).toFixed(2));
                  }}
                  className="h-10 border border-[#E2E6EF] bg-white text-slate-900 font-black !text-sm rounded-md hover:border-orange-200 hover:bg-orange-50/30 transition"
                >
                  Custom
                </button>
              </div>
            </div> */}

            {/* Keypad display and layout */}
            {/* <div className="space-y-2">
              <div className="border border-orange-200 rounded-md px-3 py-3 bg-white text-left font-mono text-lg font-black text-slate-900">
                ₹ {keypadInput}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[
                  "7", "8", "9", "back",
                  "4", "5", "6", "+",
                  "1", "2", "3", "-",
                  "00", "0", ".", "Enter"
                ].map(key => {
                  const isEnter = key === "Enter";
                  const isBack = key === "back";
                  return (
                    <button
                      key={key}
                      onClick={() => {
                        if (isEnter) handleKeypadEnter();
                        else if (isBack) handleKeypadPress("back");
                        else handleKeypadPress(key);
                      }}
                      className={`h-12 rounded-md !text-base font-black transition flex items-center justify-center border ${isEnter ? "bg-[#F85A00] border-[#F85A00] !text-white hover:bg-orange-600 col-span-1 !text-xs" :
                        isBack ? "bg-[#F85A00] border-[#F85A00] !text-white hover:bg-orange-600" :
                          "bg-white border-[#E2E6EF] text-slate-900 hover:bg-slate-50"
                        }`}
                    >
                      {isBack ? "⌫" : key}
                    </button>
                  );
                })}
              </div>
            </div> */}

            <div className="space-y-2">
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-wide block">Service Info</span>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-white border border-[#E2E6EF] rounded-lg p-3 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-7 h-7 rounded-md bg-orange-50 text-[#F85A00] flex items-center justify-center shrink-0">
                      <User size={15} />
                    </span>
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-wide">Billing By</span>
                  </div>
                  <p className="text-xs font-black text-slate-900 truncate !mb-0">{billingUserName}</p>
                  <span className="text-[10px] font-bold text-slate-500 truncate block">{billingUserRole}</span>
                </div>

                <div className="bg-white border border-orange-200 rounded-lg p-3 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-7 h-7 rounded-md bg-[#F85A00] text-white flex items-center justify-center shrink-0">
                      <Utensils size={15} />
                    </span>
                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-wide">Attending</span>
                  </div>
                  <p className="text-xs font-black text-slate-900 truncate !mb-0">{tableNo}</p>
                  <span className="text-[10px] font-bold text-slate-500 truncate block">{diningType}</span>
                </div>
              </div>
            </div>

            {/* Kitchen Status */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-slate-600 uppercase tracking-wide block">Kitchen</span>
                <span className="text-[10px] font-black text-slate-400">Avg Prep {operationsSummary.kitchen.avgPrepTime}</span>
              </div>
              <div className="bg-white border border-[#E2E6EF] rounded-lg p-3 space-y-2">
                {[
                  { label: "Ready", count: operationsSummary.kitchen.ready, dot: "bg-emerald-500", action: () => navigate("/kds?status=Ready") },
                  { label: "Cooking", count: operationsSummary.kitchen.cooking, dot: "bg-amber-400", action: () => navigate("/kds?status=Cooking") },
                  { label: "Delayed", count: operationsSummary.kitchen.delayed, dot: "bg-red-500", action: () => navigate("/kds?status=Delayed") }
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.action}
                    className="w-full flex items-center justify-between rounded-md px-2 py-1.5 text-left hover:bg-orange-50/50 transition"
                  >
                    <span className="flex items-center gap-2 text-xs font-black text-slate-800">
                      <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                      {item.label}
                    </span>
                    <span className="text-xs font-black text-slate-900 tabular-nums">{item.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Pending Orders */}
            <div className="space-y-2">
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-wide block">Pending</span>
              <div className="bg-white border border-[#E2E6EF] rounded-lg p-2 space-y-1">
                {[
                  { label: "Draft Bills", count: operationsSummary.pending.draftBills, action: () => navigate("/billing/list?status=draft") },
                  { label: "KOT Pending", count: operationsSummary.pending.kotPending, action: () => navigate("/kds?status=Pending") },
                  { label: "Payment Pending", count: operationsSummary.pending.paymentPending, action: () => navigate("/billing/list?status=pending") }
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.action}
                    className="w-full flex items-center justify-between rounded-md px-3 py-2 text-left hover:bg-orange-50/60 transition group"
                  >
                    <span className="text-xs font-black text-slate-800 group-hover:text-[#F85A00]">{item.label}</span>
                    <span className="min-w-6 text-right text-xs font-black text-slate-900 tabular-nums">{item.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Actions / Shortcut row */}
            <div className="space-y-2">
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-wide block">Actions (Shortcuts)</span>
              <div className="grid grid-cols-5 gap-2">
                {[
                  { id: 'hold', label: 'Hold Bill', shortcut: 'Ctrl+H', icon: FileText },
                  { id: 'park', label: 'Park Bill', shortcut: 'F6', icon: Clipboard },
                  { id: 'open', label: 'Open Bills', shortcut: 'Ctrl+O', icon: ShoppingBag },
                  { id: 'reprint', label: 'Reprint', shortcut: 'Ctrl+P', icon: Printer },
                  { id: 'clear', label: 'Clear', shortcut: 'Esc', icon: CircleCheck }
                ].map((act, idx) => {
                  const Icon = act.icon;
                  return (
                    <div key={idx} className="min-w-0 text-center">
                      <button
                        onClick={() => {
                          if (act.id === 'clear') { setCart([]); clearCustomer(); }
                          else if (act.id === 'hold') handleCheckout('cash', null, 'pending');
                          else message.info(`Action ${act.label}`);
                        }}
                        className="w-full h-10 border border-[#E2E6EF] bg-white rounded-md flex items-center justify-center hover:border-orange-200 hover:bg-orange-50/30 transition active:scale-95 group"
                      >
                        <Icon size={16} className="text-slate-600 group-hover:text-[#F85A00]" />
                      </button>
                      <span className="text-[9px] font-black text-slate-800 mt-1 block leading-tight truncate">{act.shortcut}</span>
                      <span className="text-[9px] font-bold text-slate-500 block leading-tight truncate">{act.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Solid Bottom Orange Bar */}
          <footer className="h-12 bg-[#F85A00] px-4 flex items-center justify-between text-white text-[11px] font-black shrink-0 absolute bottom-0 left-0 right-0 z-10">
            <span className="flex items-center gap-1.5">
              <Building2 size={14} />
              Branch: RHR Hotel, Coimbatore
            </span>
            <span className="flex items-center gap-1.5">
              <Monitor size={14} />
              POS-01
            </span>
          </footer>

        </aside>

        {/* 3. CENTER CONTENT AREA */}
        <main className="flex-1 flex flex-col overflow-hidden p-2 gap-2">

          {/* Search Header Row */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                value={itemSearch}
                onChange={e => setItemSearch(e.target.value)}
                placeholder="Search products by name / code / barcode"
                className="w-full pl-11 pr-12 border border-[#E8EAF0] rounded-xl py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/20 bg-white"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer hover:text-slate-700">
                ║█║
              </span>
            </div>

            <button className="flex items-center gap-2 border border-[#E8EAF0] bg-white text-slate-700 font-bold text-xs px-4 py-2 rounded-xl hover:bg-slate-50 transition">
              ★ Popular
            </button>
          </div>

          {/* Categories Pills Row */}
          <div className="flex items-center gap-2 shrink-0 overflow-x-auto pb-1 scrollbar-thin">
            <button
              onClick={() => setActiveTab("all")}
              className={`px-3 py-1 rounded-md !text-xs font-bold transition ${activeTab === "all" ? "bg-[#F97316] !text-white shadow-md shadow-orange-500/15" : "border border-[#E8EAF0] bg-white text-slate-600 hover:bg-slate-50"
                }`}
            >
              All
            </button>
            {(dbCategories.length > 0 ? dbCategories : ["Breakfast", "Starters", "Beverages", "Main Course", "Rice", "Breads", "Sweets"]).map(tab => {
              const isActive = activeTab === tab.toLowerCase();
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab.toLowerCase())}
                  className={`px-3 py-1 rounded-md !text-xs font-bold capitalize transition whitespace-nowrap ${isActive ? "bg-[#F97316] !text-white shadow-md shadow-orange-500/15" : "border border-[#E8EAF0] bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {/* Product Items catalogue Grid */}
          <div className="flex-1 overflow-y-auto min-h-0 p-1">
            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-5">
                {[...Array(8)].map((_, idx) => (
                  <div key={idx} className="bg-white border border-[#E8EAF0] rounded-2xl p-4 flex flex-col items-center justify-between h-48 animate-pulse">
                    <div className="w-20 h-20 rounded-full bg-slate-100/80" />
                    <div className="w-full space-y-2 mt-3">
                      <div className="h-3 bg-slate-100/80 rounded w-5/6 mx-auto" />
                      <div className="h-3 bg-slate-100/80 rounded w-1/2 mx-auto" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="text-center py-16 text-slate-400 font-bold text-sm bg-white border border-[#E8EAF0] rounded-2xl">
                No products found matching active filters
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredItems.map(item => {
                  const inCart = cart.some(c => c.id === item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => addToCart(item)}
                      className={`bg-white border rounded-2xl p-4 flex flex-col items-center cursor-pointer transition-all duration-300 relative select-none hover:-translate-y-1 ${inCart ? "border-[#F97316] ring-2 ring-orange-500/10 shadow-lg" : "border-[#E8EAF0] hover:border-orange-400 hover:shadow-md"
                        }`}
                    >
                      {/* Favourite heart icon top right */}
                      <span className="absolute top-3.5 right-3.5 text-slate-300 hover:text-red-500 transition cursor-pointer">
                        ♡
                      </span>

                      {/* Circular Food Image */}
                      <div className="w-20 h-20 rounded-full shadow-inner overflow-hidden border border-slate-100 flex items-center justify-center mb-0 bg-slate-50 shrink-0">
                        <img
                          src={item.image_url || getStockImage(item.category_name, item.product_name)}
                          alt={item.product_name}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      {/* Product details */}
                      <div className="flex flex-col items-center w-full text-center mt-1">
                        <h3 className="font-bold text-slate-800 text-xs leading-tight line-clamp-2 h-7 flex items-center justify-center">
                          {item.product_name}
                        </h3>
                        <div className="w-full flex items-center justify-between border-t border-slate-50">
                          <span className="font-black text-xs text-[#F97316]">
                            {fmt(parseFloat(item.selling_price || item.unit_price))}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(item);
                            }}
                            className="w-6 h-6 bg-[#F97316] hover:bg-orange-600 !text-white rounded-full flex items-center justify-center shadow transition active:scale-90 shrink-0"
                          >
                            <Plus size={12} strokeWidth={3} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Add Custom Item Card mapping */}
                <div
                  onClick={() => {
                    const name = prompt("Enter custom item name:");
                    const price = prompt("Enter selling price:");
                    if (name && price) {
                      addToCart({
                        id: `custom-${Date.now()}`,
                        product_name: name,
                        selling_price: parseFloat(price) || 0,
                        category_name: 'Custom',
                        image_url: ''
                      });
                    }
                  }}
                  className="border-2 border-dashed border-orange-200 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer hover:border-orange-500 hover:bg-orange-50/10 transition-all duration-300 h-[178px] text-center"
                >
                  <Plus className="text-[#F97316] mb-2" size={24} />
                  <span className="text-xs font-bold text-[#F97316]">Add Custom Item</span>
                </div>
              </div>
            )}
          </div>

          {/* Recently Ordered Row */}
          <div className="bg-white border border-[#E8EAF0] rounded-2xl p-4 space-y-2 shrink-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Recently Ordered</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Show previous recently ordered items"
                onClick={() => recentScrollRef.current?.scrollBy({ left: -240, behavior: "smooth" })}
                className="w-8 h-8 rounded-full border border-[#E8EAF0] bg-white text-slate-500 hover:text-[#F97316] hover:border-orange-200 hover:bg-orange-50/40 flex items-center justify-center shrink-0 transition"
              >
                <ArrowLeft size={15} strokeWidth={2.5} />
              </button>

              <div
                ref={recentScrollRef}
                className="flex-1 min-w-0 flex items-center gap-3 overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {[
                  { name: "Ghee Roast Dosa", img: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=50" },
                  { name: "Masala Tea", img: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=50" },
                  { name: "Coffee", img: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=50" },
                  { name: "Idli (2pcs)", img: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=50" },
                  { name: "Poori Masala", img: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=50" }
                ].map((recent, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleAddRecent(recent.name)}
                    className="flex items-center gap-2 px-3.5 py-2 border border-[#E8EAF0] rounded-xl hover:bg-slate-50 bg-white transition shrink-0"
                  >
                    <img src={recent.img} alt="" className="w-5 h-5 rounded-full object-cover shrink-0" />
                    <span className="text-xs font-bold text-slate-700 whitespace-nowrap">{recent.name}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-label="Show next recently ordered items"
                onClick={() => recentScrollRef.current?.scrollBy({ left: 240, behavior: "smooth" })}
                className="w-8 h-8 rounded-full border border-[#E8EAF0] bg-white text-slate-500 hover:text-[#F97316] hover:border-orange-200 hover:bg-orange-50/40 flex items-center justify-center shrink-0 transition"
              >
                <ArrowRight size={15} strokeWidth={2.5} />
              </button>
            </div>
          </div>

        </main>

        {/* 4. RIGHT ORDER PANEL */}
        <aside className="w-[420px] bg-white border-l border-[#E8EAF0] flex flex-col shrink-0 overflow-hidden relative shadow-2xl">

          {/* Customer Lookup Search Block */}
          <div className="px-5 pt-5 pb-3 border-b border-[#E8EAF0] space-y-3 shrink-0">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Search in Existing</span>
              {(customerName || customerPhone) && (
                <button onClick={clearCustomer} className="text-xs text-red-500 hover:text-red-700 font-bold">Clear</button>
              )}
            </div>

            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={customerInputRef}
                value={customerPhone}
                onChange={handlePhoneChange}
                onBlur={() => setTimeout(() => setSuggestions([]), 250)}
                placeholder="Search phone / customer name..."
                className="w-full pl-9 border border-[#E8EAF0] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 bg-white"
              />
              {suggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 bg-white border border-[#E8EAF0] rounded-xl shadow-xl max-h-60 overflow-y-auto z-[60]">
                  {suggestions.map(cust => (
                    <div
                      key={cust.id}
                      onMouseDown={() => handleSelectCustomer(cust)}
                      className="px-4 py-2.5 hover:bg-slate-50 cursor-pointer text-xs flex justify-between border-b border-slate-50 last:border-0 font-bold"
                    >
                      <span className="text-slate-800">{cust.customer_phone}</span>
                      <span className="text-slate-500 truncate max-w-[150px]">
                        {cust.customer_name}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {customerName && (
              <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-[#E8EAF0] text-xs">
                <User size={13} className="text-slate-400" />
                <span className="font-bold text-slate-600 truncate flex-1">{customerName}</span>
                {customerPhone && <span className="text-[10px] text-slate-400 font-semibold pl-2">({customerPhone})</span>}
              </div>
            )}
          </div>

          {/* Cart Header */}
          <div className="px-5 py-3 border-b border-[#E8EAF0] flex justify-between items-center shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase">
                Order #{isEdit ? editId.slice(-4).toUpperCase() : nextOrderNo}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleCheckout('cash', null, 'pending')}
                className="px-3 py-1.5 border border-[#E8EAF0] hover:bg-slate-50 !text-xs font-bold text-slate-600 rounded-md transition"
              >
                Hold
              </button>
              <button
                onClick={() => setCart([])}
                className="px-3 py-1.5 border border-red-200 hover:bg-red-50 !text-xs font-bold text-red-500 rounded-md transition"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="px-5 py-2 text-[11px] font-bold text-slate-400 border-b border-[#E8EAF0] shrink-0">
            {cart.length} items
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3 min-h-0 bg-white">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                <p className="text-xs font-bold">Your cart is empty</p>
                <p className="text-[10px]">Tap products to build the order</p>
              </div>
            ) : cart.map(item => (
              <div key={item.id} className="border border-[#E8EAF0] rounded-xl p-3 space-y-2">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#137333] shrink-0" title="Veg Available"></span>
                    <p className="font-bold text-xs text-slate-800 truncate !mb-0">{item.name}</p>
                  </div>
                  <div className="text-[10px] text-slate-400 font-bold">
                  ₹{parseFloat(item.price).toFixed(2)} x {item.qty}
                </div>
                  <span className="font-bold text-xs text-slate-800 shrink-0">
                    ₹{(parseFloat(item.price) * item.qty).toFixed(2)}
                  </span>
                </div>

                

                <div className="flex items-center justify-between pt-1 border-t border-slate-50">
                  <div className="flex items-center gap-1 bg-slate-50 border border-slate-100 rounded-lg p-0 shrink-0">
                    <button
                      onClick={() => updateQty(item.id, -1)}
                      className="w-6 h-6 rounded-l-md flex items-center justify-center text-slate-500 hover:bg-orange-500 hover:!text-white transition"
                    >
                      <Minus size={10} strokeWidth={3} />
                    </button>
                    <span className="w-5 text-center text-[10px] font-black text-slate-700 select-none">{item.qty}</span>
                    <button
                      onClick={() => updateQty(item.id, 1)}
                      className="w-6 h-6 rounded-r-md flex items-center justify-center text-slate-500 hover:bg-orange-500 hover:!text-white transition"
                    >
                      <Plus size={10} strokeWidth={3} />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        const note = prompt("Enter kitchen note for this item:", itemNotes[item.id] || "");
                        if (note !== null) setItemNotes(prev => ({ ...prev, [item.id]: note }));
                      }}
                      className="text-[10px] text-slate-400 hover:text-[#F97316] font-bold"
                    >
                      Add Note
                    </button>
                    <button onClick={() => removeItem(item.id)} className="text-slate-400 hover:text-red-500 transition">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {itemNotes[item.id] && (
                  <div className="text-[9px] text-[#F97316] font-bold bg-orange-50 px-2 py-1 rounded">
                    Note: {itemNotes[item.id]}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add Discount Trigger */}
          <div className="border-t border-[#E8EAF0] px-5 py-3 flex items-center justify-between text-xs font-bold text-[#F97316] cursor-pointer hover:bg-slate-50 transition shrink-0">
            <span>+ Add Discount</span>
            <span className="text-slate-400">⚙</span>
          </div>

          {/* Checkout Calculations Panel */}
          <div className="px-5 py-4 border-t border-[#E8EAF0] bg-slate-50 space-y-2.5 shrink-0">
            <div className="flex justify-between text-xs font-bold text-slate-500">
              <span>Sub Total</span>
              <span className="text-slate-800">₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-slate-500">
              <span>Tax (5%)</span>
              <span className="text-slate-800">₹{tax.toFixed(2)}</span>
            </div>

            <div className="flex justify-between text-base pt-2.5 border-t border-[#E8EAF0]">
              <span className="font-bold text-slate-800">Total</span>
              <span className="text-xl font-black text-[#F97316]">
                ₹{total.toFixed(2)}
              </span>
            </div>

            {/* Checkout CTA triggers */}
            <div className="space-y-2 pt-2">
              <button
                onClick={() => handleCheckout(paymentMethod, null, 'pending')}
                disabled={saving || cart.length === 0}
                className="w-full py-3 !mb-2 bg-[#F97316] hover:bg-orange-600 !text-white rounded-xl text-xs font-black transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                ⎙ KOT & Print
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => handleCheckout(paymentMethod, null, 'pending')}
                  disabled={saving || cart.length === 0}
                  className="py-3.5 border border-[#E8EAF0] hover:bg-slate-100 bg-white text-slate-600 rounded-xl flex flex-col items-center justify-center transition disabled:opacity-50"
                >
                  <span className="text-xs font-bold leading-tight">Draft</span>
                  <span className="text-[8px] text-slate-400 font-bold uppercase mt-0.5">Ctrl+H</span>
                </button>

                <button
                  onClick={() => {
                    if (cart.length === 0) return;
                    setSplitCash("");
                    setSplitUPI("");
                    setShowDiningPaymentModal(true);
                  }}
                  disabled={saving || cart.length === 0}
                  className="py-3.5 bg-[#F97316] hover:bg-orange-600 !text-white rounded-xl flex flex-col items-center justify-center transition disabled:opacity-50"
                >
                  <span className="text-xs font-bold leading-tight">Bill & Payment</span>
                  <span className="text-[8px] text-orange-200 font-bold uppercase mt-0.5">F5</span>
                </button>

                <button
                  onClick={() => handleCheckout(paymentMethod, null, 'paid')}
                  disabled={saving || cart.length === 0}
                  className="py-3.5 bg-[#10b981] hover:bg-emerald-600 !text-white rounded-xl flex flex-col items-center justify-center transition disabled:opacity-50"
                >
                  <span className="text-xs font-bold leading-tight">Bill & Print</span>
                  <span className="text-[8px] text-emerald-200 font-bold uppercase mt-0.5">F6</span>
                </button>
              </div>
            </div>
          </div>

        </aside>

      </div>

      {/* Dining Mode payment split modal */}
      {showDiningPaymentModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] animate-fadeIn">
          <div className="bg-white w-[380px] rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setShowDiningPaymentModal(false)}
              className="absolute top-3.5 right-3.5 p-1 rounded-full hover:bg-slate-50 text-slate-400 hover:text-slate-700 transition"
            >
              <X size={16} />
            </button>

            <h2 className="text-sm font-black text-slate-800 mb-1 flex items-center gap-1.5">
              <Utensils size={15} className="text-orange-500" /> Checkout Options
            </h2>
            <p className="text-xs text-slate-400 font-semibold mb-4 border-b border-slate-50 pb-2">
              Order Total: <span className="font-bold text-[#F97316] text-sm">{fmt(total)}</span>
            </p>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-2">Select Payment Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      handleCheckout('cash', null, 'paid');
                      setShowDiningPaymentModal(false);
                    }}
                    className="py-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-black rounded-xl transition flex flex-col items-center gap-1"
                  >
                    <Landmark size={14} /> Cash payment
                  </button>
                  <button
                    onClick={() => {
                      handleCheckout('upi', null, 'paid');
                      setShowDiningPaymentModal(false);
                    }}
                    className="py-3 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-xs font-black rounded-xl transition flex flex-col items-center gap-1"
                  >
                    <Landmark size={14} /> UPI Transfer
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-50 pt-3">
                <button
                  onClick={() => {
                    setShowDiningPaymentModal(false);
                    setSplitCash("");
                    setSplitUPI("");
                    setShowSplitModal(true);
                  }}
                  className="w-full py-2.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-black rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  <Landmark size={13} /> Or Split Cash / UPI
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Split Payment Modal (Shared by both layouts) */}
      {showSplitModal && (() => {
        const totalCash = parseFloat(splitCash) || 0;
        const totalUPI = parseFloat(splitUPI) || 0;
        const splitTotal = totalCash + totalUPI;
        return (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[110] animate-fadeIn">
            <div className="bg-white w-[380px] rounded-2xl shadow-2xl p-6 relative">
              <button
                onClick={() => setShowSplitModal(false)}
                className="absolute top-3.5 right-3.5 p-1 rounded-full hover:bg-slate-50 text-slate-400 hover:text-slate-700 transition"
              >
                <X size={16} />
              </button>

              <h2 className="text-base font-black text-slate-800 mb-1">Split Payment</h2>
              <p className="text-xs text-slate-400 font-semibold mb-4">
                Total Bill Amount: <span className="font-bold text-slate-800">{fmt(total)}</span>
              </p>

              <div className="space-y-4">
                {/* Cash Input */}
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Cash Amount</label>
                  <div className="relative mt-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={splitCash}
                      onChange={e => {
                        const val = e.target.value;
                        setSplitCash(val);
                        const enteredCash = parseFloat(val) || 0;
                        const remaining = Math.max(0, total - enteredCash);
                        setSplitUPI(remaining > 0 ? remaining.toFixed(2) : "");
                      }}
                      placeholder="0.00"
                      className="w-full border border-gray-200 rounded-xl pl-7 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                {/* UPI Input */}
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">UPI Amount</label>
                  <div className="relative mt-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={splitUPI}
                      onChange={e => setSplitUPI(e.target.value)}
                      placeholder="0.00"
                      className="w-full border border-gray-200 rounded-xl pl-7 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                {/* Split Balance Status */}
                <div className="bg-slate-50 p-3.5 rounded-xl text-xs space-y-1">
                  <div className="flex justify-between text-slate-500 font-semibold">
                    <span>Total Entered:</span>
                    <span className="font-black text-slate-800">{fmt(splitTotal)}</span>
                  </div>
                  {Math.abs(splitTotal - total) > 0.01 && (
                    <div className="flex justify-between text-red-500 font-bold">
                      <span>{splitTotal > total ? "Exceeded By:" : "Remaining Amount:"}</span>
                      <span>{fmt(Math.abs(total - splitTotal))}</span>
                    </div>
                  )}
                  {Math.abs(splitTotal - total) <= 0.01 && (
                    <div className="text-emerald-600 font-bold text-center pt-1 flex items-center justify-center gap-1">
                      <Check size={14} strokeWidth={3} /> Total Matches Perfectly!
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowSplitModal(false)}
                  className="flex-1 border border-slate-200 rounded-xl py-2 text-xs font-bold text-slate-500 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSplitSubmit}
                  disabled={saving || Math.abs(splitTotal - total) > 0.01}
                  className="flex-1 bg-[#F97316] hover:bg-orange-600 !text-white rounded-xl py-2 text-xs font-black transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-orange-500/10"
                >
                  Confirm & Pay
                </button>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}
