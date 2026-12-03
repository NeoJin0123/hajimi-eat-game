import { FoodId, SceneId } from '../game/constants';

export function FoodSvgIcon({ food, size = 18 }: { food: FoodId; size?: number }) {
  if (food === 'rice') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 12C5 8.2 8.1 5.5 12 5.5C15.9 5.5 19 8.2 19 12H5Z" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
        <path d="M4 12H20C19.6 16.4 16.2 19.5 12 19.5C7.8 19.5 4.4 16.4 4 12Z" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.8" />
        <rect x="8.5" y="19" width="7" height="2" rx="1" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.4" />
      </svg>
    );
  }
  if (food === 'yarn') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" fill="#C084FC" stroke="#3B0764" strokeWidth="1.8" />
        <path d="M6.5 9.5C9.5 8 14.5 9.5 17.5 12.5" stroke="#FDF2F8" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M7.5 15C10.5 13 13.5 11.5 16.5 8" stroke="#FDF2F8" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (food === 'coin') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.2" fill="#FBBF24" stroke="#78350F" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="5.2" stroke="#FEF9C3" strokeWidth="1.4" />
        <rect x="11" y="9" width="2" height="6" rx="0.8" fill="#FEF9C3" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="4" width="14" height="16" rx="2.5" fill="#FB923C" stroke="#431407" strokeWidth="1.8" />
      <rect x="8.5" y="4.5" width="9" height="3" fill="#FEF3C7" stroke="#431407" strokeWidth="1.4" />
      <rect x="10" y="10" width="6" height="6" rx="1" stroke="#FDE047" strokeWidth="1.5" />
    </svg>
  );
}

export function SceneSvgIcon({ scene, size = 18 }: { scene: SceneId; size?: number }) {
  if (scene === 'aquarium') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 13C7.5 7 14 7 17.5 12C19.5 10 21 9.5 21 9.5V14.5C21 14.5 19.5 14 17.5 12C14 17 7.5 17 4 13Z" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="8.5" cy="11.5" r="1.1" fill="#0F172A" />
      </svg>
    );
  }
  if (scene === 'space') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3.5L14.2 9.1L20 9.6L15.6 13.5L17 19.2L12 16.1L7 19.2L8.4 13.5L4 9.6L9.8 9.1L12 3.5Z" fill="#C084FC" stroke="#3B0764" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    );
  }
  if (scene === 'cavern') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3L17.5 9.5L15 20H9L6.5 9.5L12 3Z" fill="#FBBF24" stroke="#78350F" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M12 3V20" stroke="#FEF08A" strokeWidth="1.3" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 6.5C4 5.4 4.9 4.5 6 4.5H11.5V19.5H6C4.9 19.5 4 18.6 4 17.5V6.5Z" fill="#FB923C" stroke="#431407" strokeWidth="1.6" />
      <path d="M20 6.5C20 5.4 19.1 4.5 18 4.5H12.5V19.5H18C19.1 19.5 20 18.6 20 17.5V6.5Z" fill="#FDBA74" stroke="#431407" strokeWidth="1.6" />
    </svg>
  );
}
