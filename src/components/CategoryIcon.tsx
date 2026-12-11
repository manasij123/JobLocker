import React from "react";

interface CategoryIconProps {
  categoryId: string | null | undefined;
  className?: string;
}

/**
 * Professional vector SVG emblems for all 14 All-India Government Exam categories.
 * Modelled on official Indian government recruitment emblems:
 * - SSC / UPSC: Ashoka Chakra (24 spokes) & Sovereign Pillar Capital with laurel wreath
 * - Banking (IBPS / SBI / RBI): Central Reserve Seal with Indian Rupee (₹) & Classical Pillars
 * - Railways (RRB): Indian Railways Locomotive & Winged Wheel Emblem in 17-star ring
 * - WBPSC: West Bengal State Administrative Seal & Biswa Globe crest
 * - WB Police (WBPRB): Law Enforcement Heraldic Star & Shield Crest
 * - Defence (NDA / CDS / CAPF): Tri-Service Crossed Swords, Anchor & Eagle Wings Insignia
 * - Teaching (UGC / CTET / WBSSC): Academic Torch (Jyoti), Open Book & Laurel Seal
 * - PSU / ISRO / DRDO: Orbital Vector Rocket & Precision Engineering Gear
 * - State PSC: Parliament Dome & Dharma Chakra Seal
 * - Judiciary (High Court / Supreme Court): Scales of Justice & Dharma Chakra
 * - Medical (AIIMS / ESIC / WBHRB): Medical Shield, Cross & Rod of Asclepius
 * - Postal & Central (India Post / FCI / EPFO): Official Winged Post & Central Seal
 */
export default function CategoryIcon({
  categoryId,
  className = "h-5 w-5 shrink-0",
}: CategoryIconProps) {
  const id = (categoryId || "OTHER_GOVT").toUpperCase();

  switch (id) {
    case "SSC":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Outer SSC Crimson/Gold Seal & Laurel Wreath */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#0c192c"
            stroke="#38bdf8"
            strokeWidth="1.6"
          />
          <circle
            cx="18"
            cy="18"
            r="13"
            stroke="#fbbf24"
            strokeWidth="1"
            strokeDasharray="2 1.5"
          />
          {/* Sovereign Three-Pillar Capital Silhouette */}
          <path
            d="M14 21V11.5C14 10.67 14.67 10 15.5 10H20.5C21.33 10 22 10.67 22 11.5V21"
            stroke="#fbbf24"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M11.5 21V13.5C11.5 12.95 11.95 12.5 12.5 12.5H14M24.5 21V13.5C24.5 12.95 24.05 12.5 23.5 12.5H22"
            stroke="#fbbf24"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Abacus Base & Ashoka Chakra */}
          <path
            d="M10 21.5H26"
            stroke="#38bdf8"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle
            cx="18"
            cy="25.5"
            r="2.8"
            stroke="#38bdf8"
            strokeWidth="1.4"
          />
          <circle cx="18" cy="25.5" r="0.9" fill="#fbbf24" />
        </svg>
      );

    case "BANKING":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* RBI / IBPS Reserve Seal Ring */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#062019"
            stroke="#34d399"
            strokeWidth="1.6"
          />
          <circle
            cx="18"
            cy="18"
            r="13"
            stroke="#fbbf24"
            strokeWidth="0.9"
            strokeDasharray="2.5 1.5"
          />
          {/* Classical Reserve Pediment & Base */}
          <path
            d="M10 13.5L18 8.5L26 13.5H10Z"
            fill="#34d399"
            fillOpacity="0.2"
            stroke="#34d399"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 26.5H26.5"
            stroke="#34d399"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Official Indian Rupee (₹) Emblem at Center */}
          <path
            d="M14.5 16H21.5M14.5 18.8H21.5M18.2 16C19.6 16 20.5 16.9 20.5 18.1C20.5 19.4 19.5 20.3 17.8 20.3H15L19.8 24.5"
            stroke="#fbbf24"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "RAILWAY":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Indian Railways Circular Star Seal */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#23120b"
            stroke="#fb923c"
            strokeWidth="1.6"
          />
          <circle
            cx="18"
            cy="18"
            r="13.2"
            stroke="#fde047"
            strokeWidth="1.1"
            strokeDasharray="1.5 2"
          />
          {/* Locomotive Cab & Headlight */}
          <rect
            x="12.5"
            y="9.5"
            width="11"
            height="12"
            rx="2.5"
            fill="#fb923c"
            fillOpacity="0.2"
            stroke="#fb923c"
            strokeWidth="1.5"
          />
          <path
            d="M14.5 13H21.5"
            stroke="#fde047"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="18" cy="17.5" r="1.6" fill="#fde047" />
          {/* Railway Tracks & Winged Base */}
          <path
            d="M14 21.5L11 26.5M22 21.5L25 26.5M12 24.5H24"
            stroke="#fb923c"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case "WBPSC":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* West Bengal Public Service Commission / Biswa Globe Crest */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#1f1605"
            stroke="#fbbf24"
            strokeWidth="1.6"
          />
          {/* Globe Meridians & Latitude */}
          <circle
            cx="18"
            cy="18"
            r="10.5"
            stroke="#38bdf8"
            strokeWidth="1.4"
          />
          <ellipse
            cx="18"
            cy="18"
            rx="5.2"
            ry="10.5"
            stroke="#38bdf8"
            strokeWidth="1.1"
          />
          <path d="M7.8 18H28.2" stroke="#38bdf8" strokeWidth="1.1" />
          {/* Central Sovereign Emblem Triangle / Biswa Crest */}
          <path
            d="M18 11.5L22.5 21H13.5L18 11.5Z"
            fill="#fbbf24"
            fillOpacity="0.25"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "WB_POLICE":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Police Heraldic Shield */}
          <path
            d="M18 3.5L30 8V17.5C30 25.2 24.8 30.8 18 33C11.2 30.8 6 25.2 6 17.5V8L18 3.5Z"
            fill="#17153b"
            stroke="#818cf8"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Five-Pointed Law Enforcement Star */}
          <path
            d="M18 9.5L20.1 14.3L25.3 14.8L21.4 18.2L22.6 23.3L18 20.6L13.4 23.3L14.6 18.2L10.7 14.8L15.9 14.3L18 9.5Z"
            fill="#fbbf24"
            fillOpacity="0.25"
            stroke="#fbbf24"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "UPSC":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* UPSC Sovereign Gold & Dharma Chakra Seal */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#1c1917"
            stroke="#facc15"
            strokeWidth="1.7"
          />
          {/* Ashoka Dharma Chakra (Wheel of Law) */}
          <circle
            cx="18"
            cy="18"
            r="10"
            stroke="#facc15"
            strokeWidth="1.6"
          />
          <circle cx="18" cy="18" r="2.2" fill="#facc15" />
          {/* 8 Primary Spokes representing the 24-spoke Ashoka Chakra */}
          <path
            d="M18 8V28M8 18H28M10.9 10.9L25.1 25.1M25.1 10.9L10.9 25.1"
            stroke="#facc15"
            strokeWidth="1.2"
          />
        </svg>
      );

    case "DEFENCE":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Armed Forces Shield & Crossed Swords Insignia */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#250b14"
            stroke="#fb7185"
            strokeWidth="1.6"
          />
          {/* Crossed Swords */}
          <path
            d="M10 26L26 10M9 23L13 27M26 26L10 10M23 27L27 23"
            stroke="#fbbf24"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Central Crest Medallion */}
          <path
            d="M18 9L23 13V19C23 22.5 20.8 25.2 18 26.5C15.2 25.2 13 22.5 13 19V13L18 9Z"
            fill="#250b14"
            stroke="#fb7185"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="17.5" r="2" fill="#fbbf24" />
        </svg>
      );

    case "TEACHING":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* UGC / CTET Academic Seal */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#1e102b"
            stroke="#c084fc"
            strokeWidth="1.6"
          />
          {/* Academic Mortarboard / Cap */}
          <path
            d="M7.5 14.5L18 9.5L28.5 14.5L18 19.5L7.5 14.5Z"
            fill="#c084fc"
            fillOpacity="0.25"
            stroke="#c084fc"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M12 17V23C12 24.8 14.7 26.5 18 26.5C21.3 26.5 24 24.8 24 23V17"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M27.5 15V22.5"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case "PSU_TECH":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* ISRO / DRDO / PSU Engineering Seal */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#072227"
            stroke="#22d3ee"
            strokeWidth="1.6"
          />
          {/* Orbital Ring */}
          <ellipse
            cx="18"
            cy="18"
            rx="12"
            ry="5"
            transform="rotate(-30 18 18)"
            stroke="#fb923c"
            strokeWidth="1.4"
          />
          {/* Launch Vehicle / Vector Delta */}
          <path
            d="M18 8L22.5 24L18 21L13.5 24L18 8Z"
            fill="#22d3ee"
            fillOpacity="0.25"
            stroke="#22d3ee"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "STATE_PSC":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* State Secretariat Dome & Pillar Seal */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#062221"
            stroke="#2dd4bf"
            strokeWidth="1.6"
          />
          <path
            d="M12 16C12 12.5 14.7 9.5 18 9.5C21.3 9.5 24 12.5 24 16H12Z"
            fill="#2dd4bf"
            fillOpacity="0.2"
            stroke="#2dd4bf"
            strokeWidth="1.5"
          />
          <path
            d="M18 7V9.5M10 16H26M13 16V24M18 16V24M23 16V24M9.5 24.5H26.5"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case "JUDICIARY_LAW":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* High Court / Supreme Court Scales of Justice */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#230d24"
            stroke="#e879f9"
            strokeWidth="1.6"
          />
          <path
            d="M18 8.5V26.5M13 26.5H23M10.5 13H25.5"
            stroke="#fbbf24"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Left & Right Balance Pans */}
          <path
            d="M10.5 13L8 19.5H13L10.5 13ZM25.5 13L23 19.5H28L25.5 13Z"
            fill="#e879f9"
            fillOpacity="0.25"
            stroke="#e879f9"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "MEDICAL_HEALTH":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* AIIMS / ESIC Healthcare Shield & Cross */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#14230b"
            stroke="#a3e635"
            strokeWidth="1.6"
          />
          <path
            d="M15.5 9.5H20.5V15.5H26.5V20.5H20.5V26.5H15.5V20.5H9.5V15.5H15.5V9.5Z"
            fill="#a3e635"
            fillOpacity="0.22"
            stroke="#a3e635"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "POSTAL_CENTRAL":
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* India Post Winged Dispatch Emblem */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#270a10"
            stroke="#f87171"
            strokeWidth="1.6"
          />
          {/* Winged Post Lines */}
          <rect
            x="9.5"
            y="12"
            width="17"
            height="12"
            rx="2"
            fill="#f87171"
            fillOpacity="0.2"
            stroke="#fbbf24"
            strokeWidth="1.5"
          />
          <path
            d="M10 13L18 19L26 13"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    default:
      return (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Official Gazette / Government Dossier Emblem */}
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="#0f172a"
            stroke="#94a3b8"
            strokeWidth="1.6"
          />
          <circle
            cx="18"
            cy="18"
            r="8.5"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <circle cx="18" cy="18" r="2" fill="#fbbf24" />
          <path
            d="M18 9.5V26.5M9.5 18H26.5"
            stroke="#38bdf8"
            strokeWidth="1.2"
          />
        </svg>
      );
  }
}
