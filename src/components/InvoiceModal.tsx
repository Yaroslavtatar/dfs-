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
    // Inject print style dynamics to ensure perfect centering, high-contrast black/white styling, and exact element margins
    const style = document.createElement('style');
    style.innerHTML = `
      @media print {
        /* Set base document background to white and remove all window decorations */
        html, body {
          background-color: #ffffff !important;
          background-image: none !important;
          color: #111827 !important;
          margin: 0 !important;
          padding: 0 !important;
          height: auto !important;
          min-height: auto !important;
          overflow: visible !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        
        /* Hide all page content during print */
        body * {
          visibility: hidden !important;
        }
        
        /* Show ONLY the invoice area and its contents */
        #invoice-print-area, #invoice-print-area * {
          visibility: visible !important;
        }
        
        /* Position the print area perfectly at the top left of the page */
        #invoice-print-area {
          visibility: visible !important;
          position: absolute !important;
          top: 0 !important;
          left: 0 !important;
          right: 0 !important;
          margin: 0 auto !important; /* Centering */
          width: 170mm !important; /* Elegant fit on A4 */
          max-width: 100% !important;
          padding: 10mm !important;
          box-shadow: none !important;
          border: none !important;
          background-color: #ffffff !important;
          color: #111827 !important;
          display: block !important;
          min-height: auto !important;
        }

        /* Refine text colors and background styling for absolute pristine look on paper */
        #invoice-print-area * {
          color: #111827 !important;
          background-color: transparent !important;
          border-color: #e5e7eb !important;
          box-shadow: none !important;
        }

        /* Specific text sky colors styling */
        #invoice-print-area .text-sky-500,
        #invoice-print-area .text-sky-400 {
          color: #0284c7 !important;
        }

        /* High-contrast colors for statuses */
        #invoice-print-area .text-emerald-500, 
        #invoice-print-area .text-emerald-700 {
          color: #047857 !important;
        }

        #invoice-print-area .text-amber-500,
        #invoice-print-area .text-amber-700 {
          color: #b45309 !important;
        }

        /* Highlights total tag on paper with solid sky-blue */
        #invoice-print-area .bg-sky-500,
        #invoice-print-area .bg-sky-500 * {
          background-color: #0284c7 !important;
          color: #ffffff !important;
        }

        /* Define standard portrait dimension pages */
        @page {
          size: A4 portrait;
          margin: 15mm 15mm 15mm 15mm;
        }
      }
    `;
    document.head.appendChild(style);
    
    // Slight timeout ensures styles are correctly bounded before invoking system dialog
    setTimeout(() => {
      window.print();
      document.head.removeChild(style);
    }, 150);
  };

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;
    setIsGeneratingPdf(true);
    
    const element = invoiceRef.current;
    
    // Save original styles to restore them perfectly after rendering
    const originalMaxHeight = element.style.maxHeight;
    const originalOverflowY = element.style.overflowY;
    const originalWidth = element.style.width;
    const originalMaxWidth = element.style.maxWidth;

    // Remove heights or scrolling, and force a unified desktop aspect ratio for clean output on both mobile & desktop
    element.style.maxHeight = "none";
    element.style.overflowY = "visible";
    element.style.width = "850px";
    element.style.maxWidth = "850px";

    try {
      const canvas = await html2canvas(element, {
        scale: 3, // High quality factor for pristine text resolution
        useCORS: true,
        backgroundColor: isCyber ? "#060D25" : "#ffffff",
        scrollX: 0,
        scrollY: -window.scrollY, // fixes any vertical offset displacements
        onclone: (clonedDoc) => {
          // Replace unsupported OKLCH colors with safe standard colors
          const styles = clonedDoc.getElementsByTagName("style");
          for (let i = 0; i < styles.length; i++) {
            const styleEl = styles[i];
            if (styleEl.textContent) {
              styleEl.textContent = styleEl.textContent.replace(/oklch\([^)]+\)/g, (match) => {
                if (match.includes("/")) {
                  return "rgba(14, 165, 233, 0.15)";
                }
                return "#0ea5e9";
              });
            }
          }
        }
      });

      const imgData = canvas.toDataURL("image/png", 1.0);
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      const pdfWidth = pdf.internal.pageSize.getWidth(); // 210mm
      const pdfHeight = pdf.internal.pageSize.getHeight(); // 297mm
      
      const imgWidth = pdfWidth - 20; // leaves elegant 10mm left and right margins
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      const marginX = 10;
      let marginY = 10;
      
      // Center vertically if the content fits comfortably within a single A4 page
      if (imgHeight < pdfHeight - 20) {
        marginY = (pdfHeight - imgHeight) / 2;
      }

      pdf.addImage(imgData, "PNG", marginX, marginY, imgWidth, imgHeight);
      pdf.save(`Счет-на-оплату_${invoiceNumber}.pdf`);
    } catch (e) {
      console.error("Error generating PDF:", e);
    } finally {
      // Restore view properties untouched
      element.style.maxHeight = originalMaxHeight;
      element.style.overflowY = originalOverflowY;
      element.style.width = originalWidth;
      element.style.maxWidth = originalMaxWidth;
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
