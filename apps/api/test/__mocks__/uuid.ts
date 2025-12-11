// uuid mock for Jest
let counter = 0;
export const v4 = (): string => {
  counter++;
  return `test-uuid-${counter.toString().padStart(4, '0')}`;
};
