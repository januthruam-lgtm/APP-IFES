import React, { useState, useEffect } from "react";
import { Camera } from "lucide-react";
import { UserProfile } from "../../types";
import { getSafeInitial } from "../../utils/userDisplayName";

export interface UserAvatarProps {
  user?: Partial<UserProfile> | null;
  avatarUrl?: string;
  name?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  shape?: "circle" | "rounded";
  showEditBadge?: boolean;
  isOnline?: boolean;
  onClick?: () => void;
  className?: string;
  title?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "w-7 h-7 text-[11px]",
  sm: "w-9 h-9 text-xs",
  md: "w-11 h-11 text-sm",
  lg: "w-16 h-16 text-2xl",
  xl: "w-24 h-24 text-3xl",
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  user,
  avatarUrl,
  name,
  size = "md",
  shape = "circle",
  showEditBadge = false,
  isOnline = false,
  onClick,
  className = "",
  title,
}) => {
  const resolvedAvatar = avatarUrl ?? user?.avatar;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedAvatar]);

  const initial = user
    ? getSafeInitial(user)
    : (name?.trim()?.charAt(0)?.toUpperCase() || "E");

  const radiusClass = shape === "circle" ? "rounded-full" : "rounded-2xl";
  const hasPhoto = Boolean(resolvedAvatar && resolvedAvatar.trim() && !imgFailed);

  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      title={title}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        SIZE_CLASSES[size]
      } ${radiusClass} ${
        onClick ? "cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]" : ""
      } ${className}`}
    >
      <div
        className={`w-full h-full ${radiusClass} overflow-hidden flex items-center justify-center font-black border-2 border-[var(--app-primary)]/80 bg-[var(--app-primary)]/15 text-[var(--app-primary)] shadow-xs transition-transform ${
          onClick ? "group-hover:scale-105" : ""
        }`}
      >
        {hasPhoto ? (
          <img
            src={resolvedAvatar}
            alt={name || user?.name || "Foto de perfil"}
            className="w-full h-full object-cover"
            onError={() => setImgFailed(true)}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span>{initial}</span>
        )}
      </div>

      {isOnline && (
        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-[var(--app-card)]" />
      )}

      {showEditBadge && (
        <span
          className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[var(--app-primary)] text-white border-2 border-[var(--app-card)] flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform"
          aria-hidden="true"
        >
          <Camera className="w-3 h-3" />
        </span>
      )}
    </Tag>
  );
};
