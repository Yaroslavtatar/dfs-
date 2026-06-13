import React from "react";
import { Order, User } from "../types";
import { X, Printer, Download, ShieldCheck, Mail, Globe } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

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
  const invoiceRef = React.useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = React.useState(false);
  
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
    // Inject a print style dynamically to ensure colors are exact and high contrast
    const style = document.createElement('style');
    style.innerHTML = `
      @media print {
        body * {
          visibility: hidden;
        }
        #invoice-print-area, #invoice-print-area * {
          visibility: visible;
        }
        #invoice-print-area {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          margin: 0;
          padding: 0;
        }
        body {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        @page { size: auto;  margin: 0mm; }
        .print-force-black {
           color: #000 !important;
        }
        .print-force-border {
           border-color: #000 !important;
           border-width: 1px !important;
        }
      }
    `;
    document.head.appendChild(style);
    window.print();
    setTimeout(() => {
      document.head.removeChild(style);
    }, 1000);
  };

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;
    setIsGeneratingPdf(true);
    try {
      const element = invoiceRef.current;
      const canvas = await html2canvas(element, {
        scale: 4, // High quality
        useCORS: true,
        backgroundColor: isCyber ? "#060D25" : "#ffffff",
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight
      });

      const imgData = canvas.toDataURL("image/jpeg", 1.0);
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Счет-на-оплату_${invoiceNumber}.pdf`);
    } catch (e) {
      console.error("Error generating PDF:", e);
    } finally {
      setIsGeneratingPdf(false);
    }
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
            } print:bg-white print:border-none print:shadow-none print:w-full print:max-w-full`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header / Actions */}
            <div className={`p-4 flex justify-between items-center border-b print:hidden ${
              isCyber ? "border-[#1C2C5E] bg-[#0A1A3A]" : "bg-neutral-50 border-neutral-200"
            }`}>
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-sky-400" />
                <span className={`text-xs font-bold uppercase tracking-widest ${isCyber ? "text-white" : "text-neutral-900"}`}>
                  Электронный счет на оплату
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleDownloadPDF}
                  disabled={isGeneratingPdf}
                  className={`px-4 py-2 rounded-lg transition hover:bg-sky-500 hover:text-white flex items-center gap-2 text-xs font-bold disabled:opacity-50 ${
                    isCyber ? "text-slate-400 bg-slate-900" : "text-neutral-500 bg-neutral-100"
                  }`}
                >
                  <Download size={16} /> {isGeneratingPdf ? "Генерация..." : "Скачать цветной PDF"}
                </button>
                <button
                  onClick={handlePrint}
                  className={`px-4 py-2 rounded-lg transition hover:bg-emerald-500 hover:text-white flex items-center gap-2 text-xs font-bold ${
                    isCyber ? "text-slate-400 bg-slate-900" : "text-neutral-500 bg-neutral-100"
                  }`}
                >
                  <Printer size={16} /> Ч/Б Печать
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
            <div 
              id="invoice-print-area"
              ref={invoiceRef}
              className={`p-8 sm:p-12 overflow-y-auto max-h-[80vh] print:max-h-none print:overflow-visible print:p-8 print:m-0 print:bg-white print:text-black ${
                isCyber ? "bg-[#060D25] text-slate-300" : "bg-white text-neutral-900"
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start gap-8 mb-8 border-b pb-8 border-sky-500/10 print:border-neutral-300">
                <div>
                  <h1 className={`text-4xl font-black tracking-tighter mb-2 print-force-black ${isCyber ? "text-white" : "text-neutral-900"}`}>
                    {studioInfo.name.split(' ')[0]}<span className="text-sky-500 print:text-sky-600">{studioInfo.name.split(' ').slice(1).join(' ') || ""}</span>
                  </h1>
                  <div className="text-xs space-y-1 opacity-80 leading-relaxed print-force-black">
                    <p>{studioInfo.address}</p>
                    <p>{studioInfo.email} • {studioInfo.phone}</p>
                  </div>
                </div>
                <div className="text-right sm:text-right w-full sm:w-auto">
                  <h2 className="text-sm font-bold uppercase tracking-widest opacity-60 print-force-black">Счет на оплату</h2>
                  <p className={`text-2xl font-bold mt-1 print-force-black ${isCyber ? "text-sky-400" : "text-neutral-900"}`}>№ {invoiceNumber}</p>
                  <p className="text-sm opacity-80 mt-1 print-force-black">от {date}</p>
                </div>
              </div>

              <div className="mb-8">
                <h3 className="text-xs uppercase font-bold text-sky-500 print:text-sky-600 mb-3 tracking-widest">Покупатель</h3>
                <div className={`rounded-xl p-5 border print:border-neutral-300 print:bg-neutral-50 ${
                  isCyber ? "bg-[#04091C]/50 border-sky-900/30" : "bg-neutral-50 border-neutral-100"
                }`}>
                  <p className={`text-sm font-bold print-force-black ${isCyber ? "text-white" : "text-neutral-900"}`}>{clientEmail}</p>
                </div>
              </div>

              {/* Items Table */}
              <div className="mb-12">
                <div className={`overflow-hidden rounded-xl border print:border-neutral-300 print:bg-white ${
                  isCyber ? "border-sky-900/30 bg-[#04091C]/30" : "border-neutral-100 bg-white"
                }`}>
                  <table className="w-full text-left font-sans print-force-black">
                    <thead>
                      <tr className={`text-xs uppercase font-bold tracking-widest border-b print:border-neutral-300 print:text-neutral-800 ${
                        isCyber ? "bg-sky-900/20 text-sky-400 border-sky-900/30" : "bg-neutral-50 text-neutral-400 border-neutral-100"
                      }`}>
                        <th className="py-4 px-6">Описание услуги</th>
                        <th className="py-4 px-6">Статус</th>
                        <th className="py-4 px-6 text-right">Сумма (₽)</th>
                      </tr>
                    </thead>
                    <tbody className={`text-sm divide-y print:divide-neutral-300 ${isCyber ? "divide-sky-900/20" : "divide-neutral-100"}`}>
                      {clientOrders.map((order) => (
                        <tr key={order.id} className={isCyber ? "hover:bg-sky-500/5 print:bg-white" : "hover:bg-neutral-50 print:bg-white"}>
                          <td className="py-5 px-6">
                             <div className="flex items-center gap-3">
                               <div>
                                 <p className={`font-bold print-force-black ${isCyber ? "text-white" : "text-neutral-900"}`}>{order.service_name}</p>
                                 <p className="text-[10px] opacity-60 mt-0.5 print-force-black">Заказ № {order.id}</p>
                               </div>
                             </div>
                          </td>
                          <td className={`py-5 px-6 text-xs uppercase font-bold tracking-tight print-force-black ${
                            order.billing_status === "paid" ? "text-emerald-500 print:text-emerald-700" : "text-amber-500 print:text-amber-700"
                          }`}>
                             {order.billing_status === "paid" ? "Оплачен" : "Ожидает оплаты"}
                          </td>
                          <td className={`py-5 px-6 text-right font-bold print-force-black ${isCyber ? "text-white" : "text-neutral-900"}`}>
                             {(order.price || 0).toLocaleString("ru-RU")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end mt-6">
                  <div className="flex items-baseline gap-6 py-4 px-8 rounded-xl bg-sky-500 text-white shadow-lg shadow-sky-500/20 print:bg-sky-600 print-force-black">
                    <span className="text-xs font-bold uppercase tracking-wider opacity-90 print-force-black">Итого к оплате</span>
                    <span className="text-3xl font-black tracking-tighter print-force-black">
                      {totalAmount.toLocaleString("ru-RU")}
                      <span className="text-sm ml-1 opacity-90">₽</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-8 border-t border-sky-500/10 print:border-neutral-300 opacity-60 print:opacity-100 print-force-black">
                <p className="text-[10px] tracking-wider uppercase">© {studioInfo.name.toUpperCase()} / СПАСИБО ЗА ДОВЕРИЕ</p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
