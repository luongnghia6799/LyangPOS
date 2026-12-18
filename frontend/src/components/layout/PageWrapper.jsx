import { useRef } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_ORDER = [
    '/',
    '/pos',
    '/purchase',
    '/history',
    '/summary',
    '/ledger',
    '/inventory',
    '/inventory/conversion',
    '/products',
    '/partners',
    '/partner-profile',
    '/vouchers',
    '/banking',
    '/analysis',
    '/reports',
    '/accounting/inventory',
    '/customer-care',
    '/barcodes',
    '/invoice-designer',
    '/calculator',
    '/store-map',
    '/roles',
    '/ai-consultant',
    '/gaming',
    '/typing',
    '/settings',
];

let lastRouteIndex = 0;

function getRouteIndex(pathname) {
    const exact = ROUTE_ORDER.indexOf(pathname);
    if (exact !== -1) return exact;
    const prefix = ROUTE_ORDER.findIndex((r) => r !== '/' && pathname.startsWith(r));
    return prefix !== -1 ? prefix : 10;
}

const PageWrapper = ({ children }) => {
    const location = useLocation();
    const dirRef = useRef(null);

    if (dirRef.current === null) {
        const nextIdx = getRouteIndex(location.pathname);
        dirRef.current = nextIdx >= lastRouteIndex ? 'up' : 'down';
        lastRouteIndex = nextIdx;
    }

    const enterClass = dirRef.current === 'down' ? 'page-enter-down' : 'page-enter-up';

    return (
        <div
            className={`${enterClass} w-full h-full flex flex-col relative`}
            style={{ contain: 'layout style' }}
        >
            <div className="page-transition-sweep" aria-hidden="true" />
            <div className="relative z-10 w-full h-full flex-1 flex flex-col min-h-0 pointer-events-auto">
                {children}
            </div>
        </div>
    );
};

export default PageWrapper;
