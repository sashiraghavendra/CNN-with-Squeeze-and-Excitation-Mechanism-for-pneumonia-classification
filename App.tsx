
import React, { useState, useEffect, useCallback } from 'react';
import { 
  Activity, 
  Upload, 
  History, 
  FileText, 
  Trash2, 
  ChevronRight, 
  Loader2, 
  AlertCircle,
  Download,
  User,
  X,
  Plus,
  Eye
} from 'lucide-react';
import { analyzeXray } from './services/geminiService';
import { AnalysisResult, HistoryItem } from './types';
import { GradCamOverlay } from './components/GradCamOverlay';
import jsPDF from 'jspdf';

const App: React.FC = () => {
  const [patientName, setPatientName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activeTab, setActiveTab] = useState<'upload' | 'history'>('upload');

  // Load history from localStorage on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem('xray_history');
    if (savedHistory) {
      setHistory(JSON.parse(savedHistory));
    }
  }, []);

  const saveToHistory = useCallback((res: AnalysisResult) => {
    if (res.diagnosis === 'INVALID') return;
    
    // Store full result in history
    const updatedHistory = [res, ...history].slice(0, 50); 
    setHistory(updatedHistory);
    localStorage.setItem('xray_history', JSON.stringify(updatedHistory));
  }, [history]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        setError(null);
      };
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleAnalyze = async () => {
    if (!patientName.trim()) {
      setError("Please enter the patient's name.");
      return;
    }
    if (!imagePreview) {
      setError("Please upload an X-ray image.");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const analysis = await analyzeXray(imagePreview, patientName);
      
      if (analysis.diagnosis === 'INVALID') {
        setError("Invalid Image: Please upload a clear chest X-ray image of the lung.");
        setIsAnalyzing(false);
        return;
      }

      setResult(analysis);
      saveToHistory(analysis);
    } catch (err) {
      console.error(err);
      setError("Analysis failed. Please check your connection and try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const deleteHistoryItem = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = history.filter(item => item.id !== id);
    setHistory(updated);
    localStorage.setItem('xray_history', JSON.stringify(updated));
    if (result?.id === id) setResult(null);
  };

  const viewHistoryItem = (item: HistoryItem) => {
    setResult(item);
    setPatientName(item.patientName);
    setImagePreview(item.originalImage);
    setActiveTab('upload');
  };

  const downloadPDF = () => {
    if (!result) return;
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(30, 64, 175);
    doc.text('Clinical Analysis Report', 105, 20, { align: 'center' });
    
    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`Generated on: ${result.date}`, 105, 28, { align: 'center' });

    // Patient Info
    doc.setTextColor(0);
    doc.setFontSize(14);
    doc.text(`Patient Name: ${result.patientName}`, 20, 45);
    doc.text(`Diagnosis: ${result.diagnosis}`, 20, 55);
    doc.text(`Confidence Score: ${result.confidence}%`, 20, 65);

    // Images
    const imgY = 75;
    const imgWidth = 85;
    const imgHeight = 85;

    // Original Image
    doc.setFontSize(10);
    doc.text('Original Radiograph', 20, imgY);
    doc.addImage(result.originalImage, 'JPEG', 20, imgY + 5, imgWidth, imgHeight);

    // Grad-CAM Image if Pneumonia
    if (result.diagnosis === 'PNEUMONIA') {
      doc.text('Grad-CAM Heatmap Analysis', 110, imgY);
      const canvas = document.getElementById('grad-cam-canvas') as HTMLCanvasElement;
      if (canvas) {
        const canvasData = canvas.toDataURL('image/jpeg', 1.0);
        doc.addImage(canvasData, 'JPEG', 110, imgY + 5, imgWidth, imgHeight);
      }
    }

    // Analysis Content
    const textStart = imgY + imgHeight + 20;
    doc.setFontSize(14);
    doc.text('Detailed Findings:', 20, textStart);
    doc.setFontSize(10);
    const splitFindings = doc.splitTextToSize(result.findings, 170);
    doc.text(splitFindings, 20, textStart + 10);

    const recStart = textStart + 40;
    doc.setFontSize(14);
    doc.text('Recommendations:', 20, recStart);
    doc.setFontSize(10);
    result.recommendations.forEach((rec, idx) => {
      doc.text(`• ${rec}`, 20, recStart + 10 + (idx * 7));
    });

    doc.save(`Report_${result.patientName}_${result.id.slice(0, 8)}.pdf`);
  };

  const resetForm = () => {
    setPatientName('');
    setFile(null);
    setImagePreview(null);
    setResult(null);
    setError(null);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-200">
            <Activity className="text-white w-8 h-8" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">PneumoScan <span className="text-blue-600">AI</span></h1>
            <p className="text-slate-500 font-medium">Advanced Chest X-Ray Diagnostic Assistant</p>
          </div>
        </div>
        
        <nav className="flex bg-slate-200 p-1 rounded-xl w-fit">
          <button 
            onClick={() => setActiveTab('upload')}
            className={`flex items-center gap-2 px-6 py-2 rounded-lg font-semibold transition-all ${activeTab === 'upload' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <Upload size={18} />
            Analyze
          </button>
          <button 
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-6 py-2 rounded-lg font-semibold transition-all ${activeTab === 'history' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <History size={18} />
            History
          </button>
        </nav>
      </header>

      {activeTab === 'upload' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Input Panel */}
          <div className={`lg:col-span-4 space-y-6 ${result ? 'hidden lg:block' : ''}`}>
            <div className="glass-morphism p-6 rounded-3xl shadow-xl space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <User size={16} className="text-blue-500" />
                  Patient Name
                </label>
                <input 
                  type="text" 
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Enter full name..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  disabled={isAnalyzing || !!result}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <Upload size={16} className="text-blue-500" />
                  X-Ray Image
                </label>
                {!imagePreview ? (
                  <label className="border-2 border-dashed border-slate-300 rounded-2xl p-10 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-all">
                    <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                      <Plus className="text-blue-600" />
                    </div>
                    <span className="text-slate-600 font-medium">Click to upload JPG/PNG</span>
                    <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                  </label>
                ) : (
                  <div className="relative rounded-2xl overflow-hidden shadow-inner group">
                    <img src={imagePreview} alt="Preview" className="w-full aspect-square object-cover" />
                    {!result && !isAnalyzing && (
                      <button 
                        onClick={() => { setImagePreview(null); setFile(null); }}
                        className="absolute top-2 right-2 bg-white/90 p-2 rounded-full text-red-500 shadow-md hover:bg-red-50"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex gap-3 text-red-700 animate-pulse">
                  <AlertCircle className="shrink-0" />
                  <p className="text-sm font-medium">{error}</p>
                </div>
              )}

              {!result ? (
                <button 
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || !imagePreview || !patientName}
                  className={`w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg ${
                    isAnalyzing || !imagePreview || !patientName 
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed' 
                    : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200 hover:scale-[1.02]'
                  }`}
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Analyzing Radiograph...
                    </>
                  ) : (
                    <>
                      <Activity size={20} />
                      Start AI Diagnosis
                    </>
                  )}
                </button>
              ) : (
                <button 
                  onClick={resetForm}
                  className="w-full py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
                >
                  <Plus size={20} />
                  New Patient
                </button>
              )}
            </div>
          </div>

          {/* Results Panel */}
          <div className="lg:col-span-8">
            {isAnalyzing ? (
              <div className="h-full flex flex-col items-center justify-center glass-morphism rounded-3xl p-12 text-center space-y-4">
                <div className="relative">
                  <Loader2 className="w-16 h-16 text-blue-600 animate-spin" />
                  <Activity className="absolute inset-0 m-auto text-blue-400 w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold text-slate-800">Processing Medical Imagery</h3>
                <p className="text-slate-500 max-w-sm">Our AI is currently examining pixel patterns for architectural distortions and opacities...</p>
              </div>
            ) : result ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Visual Analysis */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest pl-1">Original View</p>
                    <div className="relative rounded-2xl overflow-hidden shadow-lg border border-slate-200">
                      <img src={result.originalImage} alt="Original" className="w-full h-auto" />
                      <div className="absolute top-2 right-2 bg-slate-900/70 text-white text-xs font-bold px-2 py-1 rounded">RADIOGRAPH</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest pl-1">
                      {result.diagnosis === 'PNEUMONIA' ? 'Heatmap Analysis' : 'Status: Normal'}
                    </p>
                    {result.diagnosis === 'PNEUMONIA' ? (
                      <GradCamOverlay imageSrc={result.originalImage} regions={result.affectedRegions} canvasId="grad-cam-canvas" />
                    ) : (
                      <div className="relative rounded-2xl overflow-hidden shadow-lg border border-green-200 bg-green-50 h-full flex flex-col items-center justify-center p-6 text-center">
                        <div className="p-4 bg-green-100 rounded-full mb-4">
                          <Activity className="text-green-600 w-10 h-10" />
                        </div>
                        <h4 className="text-xl font-bold text-green-800">No Pneumonia Detected</h4>
                        <p className="text-green-700 text-sm mt-2 opacity-80">Lung fields appear clear of clinically significant consolidation.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Findings & Details */}
                <div className="glass-morphism rounded-3xl p-8 shadow-xl border-t-4 border-blue-600">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900">Diagnosis Report</h2>
                      <p className="text-slate-500 flex items-center gap-2 mt-1">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${result.diagnosis === 'PNEUMONIA' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                          {result.diagnosis}
                        </span>
                        Confidence Score: {result.confidence}%
                      </p>
                    </div>
                    <button 
                      onClick={downloadPDF}
                      className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg active:scale-95"
                    >
                      <Download size={18} />
                      Download PDF
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-4">
                      <h4 className="text-sm font-bold text-slate-700 uppercase tracking-widest flex items-center gap-2">
                        <FileText size={16} className="text-blue-500" />
                        Clinical Description
                      </h4>
                      <p className="text-slate-600 leading-relaxed bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                        {result.description}
                      </p>
                      <h4 className="text-sm font-bold text-slate-700 uppercase tracking-widest flex items-center gap-2">
                        <ChevronRight size={16} className="text-blue-500" />
                        Specific Findings
                      </h4>
                      <p className="text-slate-600 leading-relaxed italic border-l-4 border-slate-200 pl-4">
                        {result.findings}
                      </p>
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-sm font-bold text-slate-700 uppercase tracking-widest flex items-center gap-2">
                        <Activity size={16} className="text-blue-500" />
                        Recommendations
                      </h4>
                      <ul className="space-y-3">
                        {result.recommendations.map((rec, i) => (
                          <li key={i} className="flex gap-3 text-slate-600 group">
                            <div className="mt-1 w-5 h-5 rounded-full bg-blue-50 flex items-center justify-center shrink-0 text-[10px] font-bold text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                              {i + 1}
                            </div>
                            <span className="text-sm leading-snug">{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center glass-morphism rounded-3xl p-12 text-center text-slate-400">
                <div className="mb-4 p-6 bg-slate-50 rounded-full">
                  <Upload size={48} strokeWidth={1.5} />
                </div>
                <h3 className="text-xl font-semibold text-slate-600">Ready for Analysis</h3>
                <p className="max-w-xs mt-2">Enter patient details and upload a chest X-ray to begin the AI diagnostic session.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="animate-in fade-in duration-500">
          <div className="glass-morphism rounded-3xl p-8 shadow-xl">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-2xl font-bold text-slate-900">Patient History</h2>
              <p className="text-slate-500 text-sm font-medium">Total records: {history.length}</p>
            </div>

            {history.length === 0 ? (
              <div className="py-20 text-center space-y-4">
                <History size={48} className="mx-auto text-slate-300" />
                <p className="text-slate-500 font-medium">No diagnostic history found.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left border-b border-slate-100">
                      <th className="pb-4 px-4 text-xs font-bold text-slate-400 uppercase">Patient</th>
                      <th className="pb-4 px-4 text-xs font-bold text-slate-400 uppercase">Date</th>
                      <th className="pb-4 px-4 text-xs font-bold text-slate-400 uppercase">Diagnosis</th>
                      <th className="pb-4 px-4 text-xs font-bold text-slate-400 uppercase text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((item) => (
                      <tr 
                        key={item.id} 
                        onClick={() => viewHistoryItem(item)}
                        className="group hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <img src={item.originalImage} alt="Xray" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                            <span className="font-bold text-slate-700">{item.patientName}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-slate-500 text-sm">{item.date}</td>
                        <td className="py-4 px-4">
                          <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${
                            item.diagnosis === 'PNEUMONIA' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'
                          }`}>
                            {item.diagnosis}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button className="p-2 text-slate-400 hover:text-blue-600 transition-colors">
                              <Eye size={18} />
                            </button>
                            <button 
                              onClick={(e) => deleteHistoryItem(e, item.id)}
                              className="p-2 text-slate-300 hover:text-red-500 transition-colors"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
