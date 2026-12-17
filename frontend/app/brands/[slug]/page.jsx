import { redirect } from 'next/navigation';
import { catalogUrl } from '../../storefront';

export default async function BrandPage({ params }) {
    const { slug } = await params;
    redirect(catalogUrl({ brand: slug }));
}
