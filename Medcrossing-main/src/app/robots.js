export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/admin-dashboard/',
          '/admin-login/',
          '/patient-dashboard/',
          '/doctor-dashboard/',
          '/search/',
        ],
      },
    ],
    sitemap: 'https://www.medcrossing.com/sitemap.xml',
  };
}
