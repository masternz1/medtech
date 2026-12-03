import { CategoryCards } from '../catalog';
import { PageHeading } from '../site';
import { storefront } from '../storefront';

export const metadata = { title: 'Equipment categories' };

export default async function CategoriesPage() {
    const categories = await storefront('categories');
    return (
        <>
            <PageHeading title="Equipment categories" />
            <div className="shell py-14">
                <CategoryCards categories={categories} />
            </div>
        </>
    );
}
