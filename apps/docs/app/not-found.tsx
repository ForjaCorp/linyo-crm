import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 dark:bg-gray-900 px-6 py-12 text-center">
      <div className="max-w-md">
        <h1 className="text-9xl font-extrabold text-blue-600 dark:text-blue-500 tracking-widest">
          404
        </h1>
        <div className="bg-white dark:bg-gray-800 px-4 py-2 text-sm rounded shadow-sm rotate-12 absolute -mt-16 ml-24 border border-gray-100 dark:border-gray-700 font-semibold text-gray-800 dark:text-gray-200">
          Página não encontrada
        </div>
        <h2 className="mt-8 text-2xl font-bold text-gray-900 dark:text-gray-100">
          Ops! Onde estamos?
        </h2>
        <p className="mt-4 text-gray-500 dark:text-gray-400">
          A página que você está procurando não existe ou foi movida para outro endereço.
        </p>
        <div className="mt-8">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200"
          >
            Voltar para o Início
          </Link>
        </div>
      </div>
    </div>
  );
}
