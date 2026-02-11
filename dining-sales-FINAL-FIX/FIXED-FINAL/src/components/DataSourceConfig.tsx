import React, { useState, useEffect } from 'react';
import { X, Save, FileSpreadsheet, HelpCircle, AlertTriangle, CheckCircle, Copy } from 'lucide-react';

interface DataSourceConfigProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadData: (url: string) => Promise<void>;
  detectedColumns?: string[];
}

const DataSourceConfig: React.FC<DataSourceConfigProps> = ({ isOpen, onClose, onLoadData, detectedColumns = [] }) => {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const savedUrl = localStorage.getItem('dining_dashboard_sheet_url');
    if (savedUrl) setUrl(savedUrl);
  }, []);

  useEffect(() => {
      if (url.includes('/edit')) {
          setWarning('Link ini sepertinya link Edit (privat). Pastikan Anda menggunakan link "Publish to web".');
      } else if (url && !url.includes('output=csv')) {
          setWarning('Link biasanya diakhiri dengan "output=csv".');
      } else {
          setWarning('');
      }
  }, [url]);

  const handleCopyHeader = () => {
      const headerString = "Nama Sales,Target,Actual,LY Month,LY Amount,LMLY Month,LMLY Amount,Nama Barang,Harga,Qty";
      navigator.clipboard.writeText(headerString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await onLoadData(url);
      localStorage.setItem('dining_dashboard_sheet_url', url);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data. Pastikan link CSV benar dan publik.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            <h3 className="font-semibold text-gray-900">Hubungkan Google Sheet</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <form onSubmit={handleSubmit}>
            <div className="mb-6 space-y-4">
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 text-sm text-blue-800 space-y-2">
                <div className="flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p className="font-semibold">Cara mendapatkan Link:</p>
                </div>
                <ol className="list-decimal list-inside space-y-1 ml-1 text-blue-700/80">
                  <li>Buka Google Sheet data penjualan Anda.</li>
                  <li>Klik menu <strong>File</strong> &gt; <strong>Share</strong> &gt; <strong>Publish to web</strong>.</li>
                  <li>Pilih tab sheet yang berisi data.</li>
                  <li>Ubah format dari "Web page" menjadi <strong>Comma-separated values (.csv)</strong>.</li>
                  <li>Klik <strong>Publish</strong>, lalu salin link yang muncul.</li>
                </ol>

                <div className="mt-4 pt-3 border-t border-blue-200/50">
                    <div className="flex justify-between items-center mb-1">
                        <p className="font-semibold">Format Header yang Disarankan:</p>
                        <button 
                            type="button" 
                            onClick={handleCopyHeader}
                            className="flex items-center gap-1 text-[10px] bg-white border border-blue-200 text-blue-600 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                        >
                            {copied ? <CheckCircle className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            {copied ? 'Tersalin!' : 'Salin Header'}
                        </button>
                    </div>
                    <ul className="list-disc ml-5 text-xs text-blue-600 space-y-1">
                        <li><strong>Utama:</strong> Nama Sales, Target, Actual</li>
                        <li><strong>History:</strong> Sales LY, Sales LMLY (Pastikan ada kata "Sales" atau "Total")</li>
                        <li><strong>Barang:</strong> Nama Barang, Harga, Qty</li>
                    </ul>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Link CSV Google Sheet</label>
                <input
                  type="url"
                  required
                  placeholder="https://docs.google.com/spreadsheets/d/.../pub?output=csv"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 outline-none transition-all ${warning ? 'border-yellow-300 focus:ring-yellow-200' : 'border-gray-300 focus:ring-indigo-500 focus:border-indigo-500'}`}
                />
                {warning && (
                    <div className="flex items-center gap-1.5 mt-2 text-xs text-yellow-700 bg-yellow-50 p-2 rounded">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {warning}
                    </div>
                )}
              </div>

              {detectedColumns && detectedColumns.length > 0 && (
                <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100">
                    <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                        <span className="text-xs font-bold text-emerald-800 uppercase">Kolom Terdeteksi (Diagnostik)</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {detectedColumns.map((col, idx) => (
                            <span key={idx} className="text-[10px] bg-white border border-emerald-200 px-2 py-1 rounded-full text-emerald-700 font-medium">
                                {col}
                            </span>
                        ))}
                    </div>
                </div>
              )}

              {error && (
                <div className="text-red-600 text-sm bg-red-50 p-3 rounded-lg border border-red-100">
                  {error}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 font-medium text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 font-medium text-sm flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {isLoading ? 'Memuat...' : 'Simpan & Muat Data'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default DataSourceConfig;