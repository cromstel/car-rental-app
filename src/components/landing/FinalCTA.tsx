'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const FinalCTA = () => (
  <section className="py-20 bg-blue-600 text-white">
    <div className="container mx-auto px-4 text-center">
      <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">
        Ready to start your journey in Ghana?
      </h2>
      <p className="text-lg md:text-xl text-blue-100 max-w-2xl mx-auto mb-8">
        Book your vehicle today and experience the best rental service with transparent pricing and
        GPS tracking.
      </p>
      <div className="flex flex-col sm:flex-row justify-center gap-4">
        <Button size="lg" asChild className="bg-white text-blue-600 hover:bg-gray-100">
          <Link href="/search">Find a car</Link>
        </Button>
        <Button
          size="lg"
          variant="outline"
          asChild
          className="border-white text-white hover:bg-blue-700"
        >
          <Link href="/auth/register">Create an account</Link>
        </Button>
      </div>
    </div>
  </section>
);
