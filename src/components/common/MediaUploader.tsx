import React, { useRef, useState } from 'react';
import { Camera, Upload, X, CheckCircle2, Image as ImageIcon, Loader2 } from 'lucide-react';
import { MediaService } from '../../services/mediaService';

interface MediaUploaderProps {
  value?: string | null;
  onChange: (url: string | null) => void;
  category?: 'violation' | 'achievement' | 'avatar' | 'attachment';
  label?: string;
  helperText?: string;
  required?: boolean;
}

export const MediaUploader: React.FC<MediaUploaderProps> = ({
  value,
  onChange,
  category = 'violation',
  label = 'Minh chứng đa phương tiện (Ảnh / Tài liệu)',
  helperText = 'Hỗ trợ chụp trực tiếp từ camera điện thoại hoặc tải ảnh từ máy tính. Tự động đồng bộ đa thiết bị.',
  required = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleProcessFile = async (file: File) => {
    if (!file) return;
    setIsUploading(true);
    setUploadError(null);
    try {
      const result = await MediaService.uploadFile(file, category);
      if (result.success && (result.url || result.dataUrl)) {
        onChange(result.url || result.dataUrl || null);
      } else {
        setUploadError('Không thể xử lý ảnh, vui lòng thử lại.');
      }
    } catch (err: any) {
      setUploadError('Lỗi tải tệp: ' + (err.message || 'Lỗi không xác định'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  const handleRemove = () => {
    onChange(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
          <span>{label}</span>
          {required && <span className="text-rose-500">*</span>}
        </label>
        <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
          Đồng bộ đa thiết bị
        </span>
      </div>

      {/* Hidden File Inputs */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={cameraInputRef}
        onChange={handleFileChange}
        accept="image/*"
        capture="environment"
        className="hidden"
      />

      {/* Current Preview or Upload Triggers */}
      {value ? (
        <div className="relative rounded-2xl border-2 border-emerald-300 bg-emerald-50/40 p-3 flex items-center gap-3">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-slate-900 border border-slate-200 shrink-0">
            <img
              src={value}
              alt="Minh chứng đã đính kèm"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">Đã đính kèm minh chứng hình ảnh</span>
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5 truncate">
              Ảnh đã sẵn sàng lưu và đồng bộ lên máy chủ đám mây.
            </p>
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[10px] font-bold text-blue-700 hover:text-blue-800 bg-white px-2.5 py-1 rounded-lg border border-blue-200 cursor-pointer shadow-2xs"
              >
                Đổi ảnh khác
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="text-[10px] font-bold text-rose-700 hover:text-rose-800 bg-white px-2.5 py-1 rounded-lg border border-rose-200 cursor-pointer shadow-2xs"
              >
                Xóa ảnh
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRemove}
            className="absolute top-2 right-2 p-1 rounded-full bg-slate-200 hover:bg-rose-100 text-slate-600 hover:text-rose-700 transition-colors cursor-pointer"
            title="Xóa minh chứng"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="p-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-400 bg-slate-50/70 hover:bg-blue-50/30 transition-all text-center space-y-2">
          {isUploading ? (
            <div className="py-3 flex flex-col items-center justify-center space-y-2 text-blue-600">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-xs font-bold">Đang nén và tải ảnh lên máy chủ...</span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Chụp ảnh camera</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs border border-slate-300 shadow-2xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-slate-500" />
                  <span>Tải ảnh từ máy</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
                {helperText}
              </p>
            </>
          )}

          {uploadError && (
            <p className="text-[11px] text-rose-600 font-bold pt-1">{uploadError}</p>
          )}
        </div>
      )}
    </div>
  );
};
