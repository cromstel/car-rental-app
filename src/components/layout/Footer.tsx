import Link from 'next/link';

export const Footer = () => (
  <footer className="w-full border-t border-border bg-gray-50 py-12">
    <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">
      <div className="md:col-span-1">
        <h3 className="font-semibold text-gray-900 mb-4">CIT Car Rentals</h3>
        <p className="text-sm text-gray-600 mb-4">
          Providing premium car rental services and fleet management solutions across Ghana.
        </p>
        <p className="text-xs text-gray-500">
          &copy; {new Date().getFullYear()} CIT Car Rentals. All rights reserved.
        </p>
      </div>
      <div>
        <h4 className="font-semibold text-gray-900 mb-4">Navigation</h4>
        <ul className="space-y-2 text-sm text-gray-600">
          <li>
            <Link href="/search" className="hover:text-blue-600">
              Find a Car
            </Link>
          </li>
          <li>
            <Link href="/safety" className="hover:text-blue-600">
              Safety & GPS
            </Link>
          </li>
          <li>
            <Link href="/support" className="hover:text-blue-600">
              Support
            </Link>
          </li>
        </ul>
      </div>
      <div>
        <h4 className="font-semibold text-gray-900 mb-4">Account</h4>
        <ul className="space-y-2 text-sm text-gray-600">
          <li>
            <Link href="/auth/login" className="hover:text-blue-600">
              Sign In
            </Link>
          </li>
          <li>
            <Link href="/auth/register" className="hover:text-blue-600">
              Create Account
            </Link>
          </li>
          <li>
            <Link href="/profile" className="hover:text-blue-600">
              Profile
            </Link>
          </li>
        </ul>
      </div>
      <div>
        <h4 className="font-semibold text-gray-900 mb-4">Contact</h4>
        <ul className="space-y-2 text-sm text-gray-600">
          <li>Accra, Ghana</li>
          <li>info@citcarrentals.com</li>
        </ul>
      </div>
    </div>
  </footer>
);
