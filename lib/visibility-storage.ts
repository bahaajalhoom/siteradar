export const visibilityStorageKey = "siteradar:visibility-evidence-v1";
export const visibilitySampleLimit = 60;
export const splitVisibilityAliases = (value: string) =>
  value.split(/[,\r\n]+/).map(item => item.trim()).filter(Boolean);
