import React from "react";
import { Order, User } from "../types";
import { X, Printer, Download, ShieldCheck, Mail, Globe } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientEmail: string;
  clientOrders: Order[];
  theme?: "light" | "cyber";
}

export default function InvoiceModal({ isOpen, onClose, clientEmail, clientOrders, theme = "light" }: InvoiceModalProps) {
  const isCyber = theme === "cyber";
  const date = new Date().toLocaleDateString("ru-RU");
  const invoiceNumber = `INV-${Math.floor(Math.random() * 90000) + 10000}`;
  
  const [studioInfo, setStudioInfo] = React.useState({
    name: "CRYTEAM",
    address: "г. Москва, ул. Примерная, д. 1",
    email: "info@cryteam.ru",
    phone: "+7 (495) 000-00-00"
  });

  React.useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        const data = await res.json();
        
        setStudioInfo({
          name: data.studio_name || "CRYTEAM",
          address: data.studio_address || "г. Москва, ул. Примерная, д. 1",
          email: data.studio_email || "info@cryteam.ru",
          phone: data.studio_phone || "+7 (495) 000-00-00"
        });
      } catch (e) {
        console.error("Error loading studio settings for invoice:", e);
      }
    };

    if (isOpen) {
      fetchSettings();
    }
  }, [isOpen]);

  const totalAmount = clientOrders.reduce((sum, order) => sum + (order.price || 0), 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className={`w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl flex flex-col ${
              isCyber ? "bg-[#091129] border border-[#1C2C5E]" : "bg-white"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header / Actions */}
            <div className={`p-4 flex justify-between items-center border-b print:hidden ${
              isCyber ? "border-[#1C2C5E] bg-[#0A1A3A]" : "bg-neutral-50 border-neutral-200"
            }`}>
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-sky-400" />
                <span className={`text-xs font-bold uppercase tracking-widest ${isCyber ? "text-white" : "text-neutral-900"}`}>
                  Электронный Счет-фактура
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrint}
                  className={`px-4 py-2 rounded-lg transition hover:bg-sky-500 hover:text-white flex items-center gap-2 text-xs font-bold ${
                    isCyber ? "text-slate-400 bg-slate-900" : "text-neutral-500 bg-neutral-100"
                  }`}
                >
                  <Printer size={16} /> Печать / PDF
                </button>
                <button
                  onClick={onClose}
                  className={`p-2 rounded-lg transition hover:bg-red-500 hover:text-white ${
                    isCyber ? "text-slate-400 bg-slate-900" : "text-neutral-500 bg-neutral-100"
                  }`}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Document Content */}
            <div className={`p-8 sm:p-12 overflow-y-auto max-h-[80vh] print:max-h-none print:overflow-visible print:p-0 print:m-0 ${
              isCyber ? "bg-[#060D25] text-slate-300" : "bg-white text-neutral-900"
            }`}>
              <div className="flex flex-col sm:flex-row justify-between items-start gap-8 mb-12 border-b pb-8 border-sky-500/10">
                <div>
                  <h1 className={`text-4xl font-black tracking-tighter mb-2 ${isCyber ? "text-white" : "text-neutral-900"}`}>
                    {studioInfo.name.split(' ')[0]}<span className="text-sky-500">{studioInfo.name.split(' ').slice(1).join(' ') || ""}</span>
                  </h1>
                  <div className="text-[10px] space-y-1 opacity-60 font-mono uppercase tracking-widest leading-relaxed">
                    <p>{studioInfo.address}</p>
                    <p>{studioInfo.email} • {studioInfo.phone}</p>
                  </div>
                </div>
                <div className="text-right sm:text-right w-full sm:w-auto">
                  <h2 className="text-sm font-mono font-bold uppercase tracking-widest opacity-50">Document Registry</h2>
                  <p className={`text-2xl font-bold mt-1 ${isCyber ? "text-sky-400" : "text-neutral-900"}`}>#{invoiceNumber}</p>
                  <p className="text-xs opacity-60 mt-1">{date}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
                <div>
                   <h3 className="text-[10px] uppercase font-bold text-sky-500 mb-3 tracking-widest">Client Identity</h3>
                   <div className={`rounded-2xl p-5 border ${
                     isCyber ? "bg-[#04091C]/50 border-sky-900/30" : "bg-neutral-50 border-neutral-100"
                   }`}>
                     <p className={`font-mono text-sm font-bold ${isCyber ? "text-white" : "text-neutral-900"}`}>{clientEmail}</p>
                     <p className="text-[10px] uppercase tracking-wider opacity-50 mt-1">Authorized User</p>
                   </div>
                </div>
                <div className="flex flex-col justify-end">
                   <div className={`rounded-2xl p-5 border text-right ${
                     isCyber ? "bg-sky-500/5 border-sky-500/20" : "bg-sky-50 border-sky-100"
                   }`}>
                     <p className={`text-[10px] uppercase font-bold mb-1 ${isCyber ? "text-sky-400" : "text-sky-600"}`}>Account Status</p>
                     <p className={`text-lg font-black ${isCyber ? "text-white" : "text-neutral-900"}`}>ACTIVE_LEDGER</p>
                   </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="mb-12">
                <div className={`overflow-hidden rounded-2xl border ${
                  isCyber ? "border-sky-900/30 bg-[#04091C]/30" : "border-neutral-100 bg-white"
                }`}>
                  <table className="w-full text-left font-sans">
                    <thead>
                      <tr className={`text-[10px] uppercase font-bold tracking-widest ${
                        isCyber ? "bg-sky-900/20 text-sky-400" : "bg-neutral-50 text-neutral-400"
                      }`}>
                        <th className="py-4 px-6">Description</th>
                        <th className="py-4 px-6">Billing Mode</th>
                        <th className="py-4 px-6 text-right">Credit (RUB)</th>
                      </tr>
                    </thead>
                    <tbody className={`text-sm divide-y ${isCyber ? "divide-sky-900/20" : "divide-neutral-100"}`}>
                      {clientOrders.map((order) => (
                        <tr key={order.id} className={isCyber ? "hover:bg-sky-500/5" : "hover:bg-neutral-50"}>
                          <td className="py-5 px-6">
                             <div className="flex items-center gap-3">
                               <div className={`w-1.5 h-1.5 rounded-full ${order.billing_status === "paid" ? "bg-emerald-500" : "bg-amber-500"}`} />
                               <div>
                                 <p className={`font-bold ${isCyber ? "text-white" : "text-neutral-900"}`}>{order.service_name}</p>
                                 <p className="text-[10px] font-mono opacity-40 mt-0.5">ORD_REF: {order.id}</p>
                               </div>
                             </div>
                          </td>
                          <td className={`py-5 px-6 text-[10px] font-mono uppercase font-bold tracking-tight ${
                            order.billing_status === "paid" ? "text-emerald-500" : "text-amber-500"
                          }`}>
                             {order.billing_status === "paid" ? "Confirmed" : "Pending_Verification"}
                          </td>
                          <td className={`py-5 px-6 text-right font-mono font-bold ${isCyber ? "text-white" : "text-neutral-900"}`}>
                             {(order.price || 0).toLocaleString("ru-RU")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end mt-6">
                  <div className="flex items-baseline gap-6 py-4 px-8 rounded-2xl bg-sky-500 text-white shadow-lg shadow-sky-500/20">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80">Total Liquidity</span>
                    <span className="text-3xl font-black font-mono tracking-tighter">
                      {totalAmount.toLocaleString("ru-RU")}
                      <span className="text-sm ml-1 opacity-70">₽</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-8 border-t border-sky-500/10 opacity-40 grayscale hover:grayscale-0 transition-all duration-500">
                <p className="text-[9px] font-mono uppercase tracking-[0.1em]">© {studioInfo.name.toUpperCase()} / CRYPAY_v2.5</p>
                <div className="flex gap-4">
                  <ShieldCheck size={24} />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
