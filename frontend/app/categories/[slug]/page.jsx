import { redirect } from 'next/navigation';
import { catalogUrl } from '../../storefront';

export default async function CategoryPage({ params }) {
    const { slug } = await params;
    redirect(catalogUrl({ category: slug }));
}
