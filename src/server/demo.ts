/**
 * Demo mode is for this computer, or a test copy behind one password (`door.ts`): sample people and staff exist, and codes and email links are shown on screen because nothing sends them.
 * It can never be on with a hosted database, whatever else is set.
 */
export const isDemo = () => !process.env.DATABASE_URL && (process.env.NODE_ENV !== 'production' || process.env.PAYMENOW_DEMO === 'on') && process.env.PAYMENOW_DEMO !== 'off';
