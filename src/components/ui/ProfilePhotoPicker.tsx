import React, { useRef, useState } from "react";
import { Camera, Upload, Trash2, Link as LinkIcon, Check, AlertCircle, Loader2, Sparkles } from "lucide-react";
import { UserProfile } from "../../types";
import { UserAvatar } from "./UserAvatar";
import { compressProfileImage, isValidImageUrl } from "../../utils/imageCompression";
import { auth } from "../../lib/firebase";

export interface ProfilePhotoPickerProps {
  user: Partial<UserProfile>;
  currentAvatar?: string;
  onChangeAvatar: (newAvatar: string | undefined) => void;
  compact?: boolean;
}

export const ProfilePhotoPicker: React.FC<ProfilePhotoPickerProps> = ({
  user,
  currentAvatar,
  onChangeAvatar,
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlValue, setUrlValue] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeAvatar = currentAvatar !== undefined ? currentAvatar : user.avatar;
  const googlePhotoUrl = auth?.currentUser?.photoURL || undefined;

  const notifySuccess = (msg: string) => {
    setErrorMsg(null);
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 2500);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setIsProcessing(true);

    try {
      const compressedDataUrl = await compressProfileImage(file);
      onChangeAvatar(compressedDataUrl);
      notifySuccess("Foto de perfil atualizada!");
    } catch (err: any) {
      setErrorMsg(err?.message || "Não foi possível processar esta foto.");
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlValue.trim();
    if (!isValidImageUrl(trimmed)) {
      setErrorMsg("Informe um link válido começando com https:// ou http://.");
      return;
    }
    onChangeAvatar(trimmed);
    setUrlValue("");
    setShowUrlInput(false);
    notifySuccess("Foto por link aplicada!");
  };

  const handleUseGooglePhoto = () => {
    if (!googlePhotoUrl) return;
    onChangeAvatar(googlePhotoUrl);
    notifySuccess("Foto da sua conta Google aplicada!");
  };

  const handleRemovePhoto = () => {
    onChangeAvatar(undefined);
    setErrorMsg(null);
    notifySuccess("Foto removida.");
  };

  return (
    <div
      className={`rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-secondary)]/60 ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      } space-y-3`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Selecionar arquivo de foto de perfil"
      />

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative shrink-0">
          <UserAvatar
            user={user}
            avatarUrl={activeAvatar}
            size={compact ? "lg" : "xl"}
            showEditBadge
            onClick={() => fileInputRef.current?.click()}
            title="Clique para enviar ou trocar sua foto de perfil"
          />
          {isProcessing && (
            <div className="absolute inset-0 rounded-full bg-black/55 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-white animate-spin" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-[var(--app-text)] flex items-center justify-center sm:justify-start gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[var(--app-primary)]" />
              Foto de Perfil
            </h4>
            <p className="text-[11px] text-[var(--app-text-muted)] mt-0.5">
              Envie uma foto do seu celular/PC ou cole o link de uma imagem.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-[var(--app-primary)] hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{activeAvatar ? "Trocar Foto" : "Enviar Foto"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowUrlInput((prev) => !prev);
                setErrorMsg(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-[var(--app-bg)] hover:bg-[var(--app-border)]/40 text-[var(--app-text)] border border-[var(--app-border)] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <LinkIcon className="w-3.5 h-3.5 text-[var(--app-primary)]" />
              <span>Usar Link</span>
            </button>

            {googlePhotoUrl && activeAvatar !== googlePhotoUrl && (
              <button
                type="button"
                onClick={handleUseGooglePhoto}
                className="px-3 py-1.5 rounded-xl bg-[var(--app-bg)] hover:bg-[var(--app-border)]/40 text-[var(--app-text)] border border-[var(--app-border)] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Foto Google</span>
              </button>
            )}

            {activeAvatar && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remover</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {showUrlInput && (
        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--app-border)]">
          <input
            type="url"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            placeholder="https://exemplo.com/minha-foto.jpg"
            className="flex-1 px-3 py-2 rounded-xl bg-[var(--app-bg)] border border-[var(--app-border)] text-xs text-[var(--app-text)] outline-none focus:border-[var(--app-primary)]"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="px-4 py-2 rounded-xl bg-[var(--app-primary)] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 transition shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Aplicar</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px] font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
};
