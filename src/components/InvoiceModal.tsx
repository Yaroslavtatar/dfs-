import React from "react";
import { Order } from "../types";
import { X, Printer, Download, FileText } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { formatDate, formatRub, getInvoiceNumber, getInvoiceState } from "../lib/orderStatus";

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientEmail: string;
  /** Имя заказчика. Необязательно: из админки передаётся только email. */
  clientName?: string;
  clientOrders: Order[];
  theme?: "light" | "cyber";
}

/*
 * Сам счёт — это документ, поэтому он всегда на белой «бумаге», в любой теме сайта.
 * Цвета задаём inline-стилями в hex: так PDF и печать выглядят одинаково
 * и не зависят от палитры Tailwind (html2canvas не понимает oklch).
 */
const INK = "#111827";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";
const SOFT = "#f9fafb";
const GREEN = "#047857";
const AMBER = "#b45309";

export default function InvoiceModal({ isOpen, onClose, clientEmail, clientName, clientOrders, theme = "light" }: InvoiceModalProps) {
  const dark = theme === "cyber";
  const invoiceRef = React.useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = React.useState(false);

  const [studioInfo, setStudioInfo] = React.useState({
    name: "CRYTEAM",
    address: "",
    email: "info@cryteam.ru",
    phone: ""
  });

  React.useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/settings");
        const data = await res.json();
        if (cancelled) return;
        setStudioInfo({
          name: data.studio_name || "CRYTEAM",
          address: data.studio_address || "",
          email: data.studio_email || "info@cryteam.ru",
          phone: data.studio_phone || ""
        });
      } catch (e) {
        console.error("Error loading studio settings for invoice:", e);
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen]);

  // Номер и дата берутся из заказа, поэтому не меняются при повторном открытии.
  const isSingle = clientOrders.length === 1;
  const lastOrder = clientOrders.reduce<Order | null>((acc, o) => (!acc || o.id > acc.id ? o : acc), null);
  const invoiceNumber = lastOrder ? getInvoiceNumber(lastOrder.id) + (isSingle ? "" : `/${clientOrders.length}`) : "—";
  const invoiceDate = formatDate(lastOrder?.created_at) !== "—" ? formatDate(lastOrder?.created_at) : new Date().toLocaleDateString("ru-RU");

  const total = clientOrders.reduce((sum, o) => sum + (o.price || 0), 0);
  const paidTotal = clientOrders.reduce((sum, o) => sum + (getInvoiceState(o) === "paid" ? (o.price || 0) : 0), 0);
  const cancelledTotal = clientOrders.reduce((sum, o) => sum + (getInvoiceState(o) === "cancelled" ? (o.price || 0) : 0), 0);
  const dueTotal = Math.max(0, total - paidTotal - cancelledTotal);
  const allPaid = clientOrders.length > 0 && clientOrders.every(o => getInvoiceState(o) === "paid");
  const allCancelled = clientOrders.length > 0 && clientOrders.every(o => getInvoiceState(o) === "cancelled");

  const stamp = allPaid
    ? { text: "ОПЛАЧЕН", color: GREEN }
    : allCancelled
      ? { text: "АННУЛИРОВАН", color: "#b91c1c" }
      : { text: "ОЖИДАЕТ ОПЛАТЫ", color: AMBER };

  const fileName = `Счет_${invoiceNumber.replace("/", "-")}.pdf`;

  const handlePrint = () => {
    const style = document.createElement("style");
    style.innerHTML = `
      @media print {
        html, body {
          background: #ffffff !important;
          margin: 0 !important;
          padding: 0 !important;
          height: auto !important;
          overflow: visible !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body * { visibility: hidden !important; }
        #invoice-print-area, #invoice-print-area * { visibility: visible !important; }
        #invoice-print-area {
          position: absolute !important;
          top: 0 !important;
          left: 0 !important;
          right: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          max-height: none !important;
          overflow: visible !important;
          margin: 0 !important;
          box-shadow: none !important;
        }
        @page { size: A4 portrait; margin: 14mm; }
      }
    `;
    document.head.appendChild(style);
    setTimeout(() => {
      window.print();
      document.head.removeChild(style);
    }, 150);
  };

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;
    setIsGeneratingPdf(true);

    const element = invoiceRef.current;
    const original = {
      maxHeight: element.style.maxHeight,
      overflowY: element.style.overflowY,
      width: element.style.width,
      maxWidth: element.style.maxWidth,
    };

    // Снимаем ограничение по высоте и фиксируем ширину, чтобы PDF с телефона и с компьютера выглядел одинаково.
    element.style.maxHeight = "none";
    element.style.overflowY = "visible";
    element.style.width = "820px";
    element.style.maxWidth = "820px";

    try {
      const canvas = await html2canvas(element, {
        scale: 3,
        useCORS: true,
        backgroundColor: "#ffffff",
        scrollX: 0,
        scrollY: -window.scrollY,
        onclone: (clonedDoc) => {
          // html2canvas не умеет читать oklch() из палитры Tailwind; в документе они не используются, но парсер не должен спотыкаться.
          const styles = clonedDoc.getElementsByTagName("style");
          for (let i = 0; i < styles.length; i++) {
            const el = styles[i];
            if (el.textContent) {
              el.textContent = el.textContent.replace(/oklch\([^)]+\)/g, "#6b7280");
            }
          }
        }
      });

      const imgData = canvas.toDataURL("image/png", 1.0);
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;

      // Вписываем документ в одну страницу A4: по ширине, а если слишком длинный — по высоте.
      let imgW = pageW - margin * 2;
      let imgH = (canvas.height * imgW) / canvas.width;
      const maxH = pageH - margin * 2;
      if (imgH > maxH) {
        imgW = (canvas.width * maxH) / canvas.height;
        imgH = maxH;
      }
      const x = (pageW - imgW) / 2;

      pdf.addImage(imgData, "PNG", x, margin, imgW, imgH);
      pdf.save(fileName);
    } catch (e) {
      console.error("Error generating PDF:", e);
      alert("Не удалось создать PDF. Попробуйте кнопку «Печать» и выберите «Сохранить как PDF».");
    } finally {
      element.style.maxHeight = original.maxHeight;
      element.style.overflowY = original.overflowY;
      element.style.width = original.width;
      element.style.maxWidth = original.maxWidth;
      setIsGeneratingPdf(false);
    }
  };

  const chrome = dark
    ? { bg: "bg-[#17181c] border-[#25262c]", bar: "bg-[#1e1f25] border-[#25262c]", title: "text-neutral-100", btn: "bg-[#25262c] text-neutral-200 hover:bg-[#2f3139]" }
    : { bg: "bg-white border-neutral-200", bar: "bg-neutral-50 border-neutral-200", title: "text-neutral-900", btn: "bg-neutral-100 text-neutral-700 hover:bg-neutral-200" };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={`Счёт ${invoiceNumber}`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 16 }}
            className={`w-full max-w-3xl rounded-lg overflow-hidden shadow-2xl flex flex-col border ${chrome.bg} print:border-none print:shadow-none print:max-w-full`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Панель действий (в печать не попадает) */}
            <div className={`px-4 py-3 flex flex-wrap justify-between items-center gap-2 border-b print:hidden ${chrome.bar}`}>
              <div className="flex items-center gap-2 min-w-0">
                <FileText size={16} className={dark ? "text-sky-400" : "text-neutral-500"} />
                <span className={`text-sm font-bold truncate ${chrome.title}`}>Счёт {invoiceNumber}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadPDF}
                  disabled={isGeneratingPdf}
                  className={`px-3 py-2 rounded-md transition flex items-center gap-2 text-xs font-bold disabled:opacity-50 cursor-pointer ${dark ? "bg-sky-600 text-white hover:bg-sky-500" : "bg-neutral-900 text-white hover:bg-neutral-700"}`}
                >
                  <Download size={14} /> {isGeneratingPdf ? "Создаём…" : "Скачать PDF"}
                </button>
                <button
                  onClick={handlePrint}
                  className={`px-3 py-2 rounded-md transition flex items-center gap-2 text-xs font-bold cursor-pointer ${chrome.btn}`}
                >
                  <Printer size={14} /> Печать
                </button>
                <button
                  onClick={onClose}
                  aria-label="Закрыть"
                  className={`p-2 rounded-md transition cursor-pointer ${chrome.btn}`}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Документ */}
            <div className={`overflow-y-auto max-h-[80vh] print:max-h-none print:overflow-visible ${dark ? "bg-[#0f1013] p-3 sm:p-6" : "bg-neutral-100 p-3 sm:p-6"} print:bg-white print:p-0`}>
              <div
                id="invoice-print-area"
                ref={invoiceRef}
                className="mx-auto w-full p-6 sm:p-10 font-sans"
                style={{ background: "#ffffff", color: INK, maxWidth: 820, border: `1px solid ${LINE}`, borderRadius: 6 }}
              >
                {/* Шапка: исполнитель и номер */}
                <div className="flex flex-col sm:flex-row justify-between gap-6 pb-6" style={{ borderBottom: `2px solid ${INK}` }}>
                  <div>
                    <p className="text-2xl font-black tracking-tight" style={{ color: INK }}>{studioInfo.name}</p>
                    <div className="text-xs mt-2 leading-relaxed" style={{ color: MUTED }}>
                      {studioInfo.address && <p>{studioInfo.address}</p>}
                      <p>{[studioInfo.email, studioInfo.phone].filter(Boolean).join(" · ")}</p>
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
                      {isSingle ? "Счёт на оплату" : "Сводный счёт"}
                    </p>
                    <p className="text-2xl font-bold mt-1" style={{ color: INK }}>№ {invoiceNumber}</p>
                    <p className="text-sm mt-1" style={{ color: MUTED }}>от {invoiceDate}</p>
                    <span
                      className="inline-block mt-3 px-3 py-1 text-[11px] font-bold tracking-widest"
                      style={{ color: stamp.color, border: `2px solid ${stamp.color}`, borderRadius: 4 }}
                    >
                      {stamp.text}
                    </span>
                  </div>
                </div>

                {/* Стороны */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6" style={{ borderBottom: `1px solid ${LINE}` }}>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest mb-1.5" style={{ color: MUTED }}>Исполнитель</p>
                    <p className="text-sm font-semibold" style={{ color: INK }}>{studioInfo.name}</p>
                    <p className="text-xs mt-0.5" style={{ color: MUTED }}>{studioInfo.email}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest mb-1.5" style={{ color: MUTED }}>Заказчик</p>
                    {clientName && <p className="text-sm font-semibold" style={{ color: INK }}>{clientName}</p>}
                    <p className={clientName ? "text-xs mt-0.5" : "text-sm font-semibold"} style={{ color: clientName ? MUTED : INK }}>{clientEmail}</p>
                  </div>
                </div>

                {/* Позиции */}
                <div className="py-6">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm" style={{ borderCollapse: "collapse", minWidth: 480 }}>
                      <thead>
                        <tr style={{ background: SOFT, color: MUTED }}>
                          <th className="py-2.5 px-3 text-xs font-semibold w-10" style={{ borderBottom: `1px solid ${LINE}` }}>№</th>
                          <th className="py-2.5 px-3 text-xs font-semibold" style={{ borderBottom: `1px solid ${LINE}` }}>Наименование</th>
                          <th className="py-2.5 px-3 text-xs font-semibold text-center" style={{ borderBottom: `1px solid ${LINE}` }}>Кол-во</th>
                          <th className="py-2.5 px-3 text-xs font-semibold text-right" style={{ borderBottom: `1px solid ${LINE}` }}>Сумма</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientOrders.map((order, index) => {
                          const state = getInvoiceState(order);
                          return (
                            <tr key={order.id}>
                              <td className="py-3.5 px-3 align-top" style={{ color: MUTED, borderBottom: `1px solid ${LINE}` }}>{index + 1}</td>
                              <td className="py-3.5 px-3 align-top" style={{ borderBottom: `1px solid ${LINE}` }}>
                                <p className="font-semibold" style={{ color: INK }}>{order.service_name}</p>
                                <p className="text-xs mt-0.5" style={{ color: MUTED }}>
                                  Заказ {getInvoiceNumber(order.id)} от {formatDate(order.created_at)}
                                  {state === "paid" && <span style={{ color: GREEN }}> · оплачен</span>}
                                  {state === "cancelled" && <span style={{ color: "#b91c1c" }}> · аннулирован</span>}
                                </p>
                              </td>
                              <td className="py-3.5 px-3 text-center align-top" style={{ color: INK, borderBottom: `1px solid ${LINE}` }}>1</td>
                              <td className="py-3.5 px-3 text-right font-semibold align-top whitespace-nowrap" style={{ color: INK, borderBottom: `1px solid ${LINE}` }}>
                                {formatRub(order.price)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Итоги */}
                  <div className="flex justify-end mt-5">
                    <dl className="w-full sm:w-72 text-sm space-y-1.5">
                      <div className="flex justify-between gap-6">
                        <dt style={{ color: MUTED }}>Итого</dt>
                        <dd className="font-semibold tabular-nums" style={{ color: INK }}>{formatRub(total)}</dd>
                      </div>
                      {paidTotal > 0 && !allPaid && (
                        <div className="flex justify-between gap-6">
                          <dt style={{ color: MUTED }}>Уже оплачено</dt>
                          <dd className="font-semibold tabular-nums" style={{ color: GREEN }}>− {formatRub(paidTotal)}</dd>
                        </div>
                      )}
                      {cancelledTotal > 0 && !allCancelled && (
                        <div className="flex justify-between gap-6">
                          <dt style={{ color: MUTED }}>Аннулировано</dt>
                          <dd className="font-semibold tabular-nums" style={{ color: MUTED }}>− {formatRub(cancelledTotal)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between items-baseline gap-6 pt-3 mt-1" style={{ borderTop: `2px solid ${INK}` }}>
                        <dt className="font-bold" style={{ color: INK }}>{allPaid ? "Оплачено" : "К оплате"}</dt>
                        <dd className="text-xl font-black tabular-nums" style={{ color: allPaid ? GREEN : INK }}>
                          {formatRub(allPaid ? total : dueTotal)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Подвал документа */}
                <div className="pt-5 text-xs leading-relaxed" style={{ borderTop: `1px solid ${LINE}`, color: MUTED }}>
                  <p>Оплатить счёт можно онлайн в личном кабинете на сайте студии: раздел «Счета», кнопка «Оплатить».</p>
                  <p className="mt-1">Вопросы по счёту: {studioInfo.email}. Спасибо, что выбрали {studioInfo.name}.</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
