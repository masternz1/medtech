import { PolicyPage, PolicySection } from '../policy';

export const metadata = { title: 'Privacy & Data Protection' };

export default function PrivacyPage() {
    return (
        <PolicyPage title="Privacy Policy">
            <p>MedTech Distributions is committed to protecting the confidentiality of healthcare institutions, doctors, procurement officers, and hospital managers who interact with our platform.</p>
            <PolicySection title="Information We Collect">
                We collect professional contact details (name, hospital/organization name, email, phone number, clinical shipping addresses) strictly for the purposes of fulfilling medical orders, preparing quotation proposals, generating VAT invoices, and dispatching biomedical engineers for installation.
            </PolicySection>
            <PolicySection title="Payment Security">
                All online credit/debit card transactions are processed securely via PCI-DSS compliant payment gateways (Paystack and Flutterwave). MedTech Distributions does not store your card numbers or CVV codes on our servers.
            </PolicySection>
        </PolicyPage>
    );
}
