export const storeContact = {
  phone: process.env.NEXT_PUBLIC_STORE_PHONE?.trim() || '',
  email: process.env.NEXT_PUBLIC_STORE_EMAIL?.trim() || '',
  instagram: process.env.NEXT_PUBLIC_STORE_INSTAGRAM?.trim() || '',
};
