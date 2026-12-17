import { PolicyPage, PolicySection } from '../policy';

export const metadata = { title: 'Terms of Supply & Warranty' };

export default function TermsPage() {
    return (
        <PolicyPage title="Terms of Supply &amp; Clinical Equipment Warranty">
            <PolicySection title="1. Acceptance of Medical Equipment Terms">
                By placing an order or requesting a formal quotation with MedTech Distributions, you acknowledge that all products supplied are intended for clinical, hospital, diagnostic, laboratory, or healthcare training use by qualified healthcare practitioners.
            </PolicySection>
            <PolicySection title="2. Warranty &amp; Technical Support">
                All medical devices carry OEM warranties against manufacturing defects for the period specified on the respective product invoice or quotation (typically 1 to 3 years). Warranty covers genuine parts and authorized factory service. It does not cover damage caused by unauthorized modifications, electrical surges without approved voltage regulation, physical impact, or use of incompatible non-OEM consumables.
            </PolicySection>
            <PolicySection title="3. Commissioning &amp; Handover">
                For intensive care ventilators, patient monitoring networks, and diagnostic systems where professional commissioning is purchased, warranty begins upon signing of the Biomedical Handover &amp; Calibration Certificate.
            </PolicySection>
            <PolicySection title="4. Returns &amp; Discrepancies">
                Discrepancies in shipment or transit damages must be documented upon arrival and reported within 7 business days. Due to hygiene, regulatory sterility protocols, and infection control standards, sterile consumables cannot be returned once opened.
            </PolicySection>
        </PolicyPage>
    );
}
