const logoUrl = `${import.meta.env.BASE_URL}smarttransit-logo.webp`;

export default function BrandLogo({ className = '', decorative = true }) {
  return <img className={`smarttransit-logo ${className}`.trim()} src={logoUrl} alt={decorative ? '' : 'SmartTransit Rwanda'} width="512" height="512" />;
}
