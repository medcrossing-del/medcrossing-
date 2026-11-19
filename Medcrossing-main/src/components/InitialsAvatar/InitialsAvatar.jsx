"use client";
import React from "react";
import { getInitials } from "../../utils/avatarUtils";

/**
 * Circular initials-based avatar, used as the fallback for Guest/Patient
 * users who don't have a real uploaded profile picture. Drop-in replacement
 * for the <Image src={profileImageSrc} .../> avatar markup — pass the same
 * pixel size and border you were using before so spacing/positioning don't
 * change.
 */
const InitialsAvatar = ({
  name,
  size = 48,
  fontSize,
  backgroundColor = "#8C181B", // matches the app's existing brand/maroon avatar background
  color = "#ffffff",
  border,
  style = {},
  className = "",
}) => {
  const initials = getInitials(name) || "?";
  const computedFontSize = fontSize || Math.round(size * 0.4);

  return (
    <div
      className={className}
      role="img"
      aria-label={`${name || "User"} avatar`}
      title={name || "User"}
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        borderRadius: "50%",
        backgroundColor,
        color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "Gilroy-Bold, sans-serif",
        fontSize: computedFontSize,
        fontWeight: 600,
        letterSpacing: "0.5px",
        userSelect: "none",
        border,
        ...style,
      }}
    >
      {initials}
    </div>
  );
};

export default InitialsAvatar;