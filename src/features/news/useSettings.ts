import { useProfile } from '@/features/account/useMember';

export { saveSettings } from '@/features/account/useMember';
export const useSettings = () => useProfile().settings;
