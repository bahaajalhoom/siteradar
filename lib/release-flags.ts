// Keep the public AI visibility surfaces hidden until paid sources are configured and verified.
// Disabling this flag does not erase saved observations or alter the existing SerpApi integration.
export const showAiVisibility = process.env.NEXT_PUBLIC_SITERADAR_AI_VISIBILITY === "true";
