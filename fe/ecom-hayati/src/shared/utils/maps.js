
export const googleMapsUrl = (latitude, longitude) => {
  if (latitude == null || longitude == null || latitude === '' || longitude === '') {
    return '';
  }
  return `https://www.google.com/maps?q=${encodeURIComponent(`${latitude},${longitude}`)}`;
};
