export const loadMedcrossingLogo = async () => {
  const response = await fetch("/images/medcrossing-original-logo.png");
  if (!response.ok) {
    throw new Error(`Unable to load MedCrossing logo (${response.status})`);
  }

  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read MedCrossing logo"));
    reader.readAsDataURL(blob);
  });
};
