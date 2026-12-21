// Every string the storefront shows. Plurals use vue-i18n's pipe syntax ("zero | one | many");
// a literal @ must be written {'@'} (a bare @ starts a linked message).
export default {
    app: {
        name: 'Sellout Pizza',
        homeLabel: 'Sellout Pizza home',
        copyright: '© {year} Sellout Pizza',
    },

    titles: {
        home: 'Order pizza for pickup',
        cart: 'Your order',
        orderComplete: 'Your order',
        about: 'About',
        leaderboard: 'Leaderboard',
        notFound: 'Page not found',
    },

    nav: {
        about: 'About',
        leaderboard: 'Leaderboard',
        footer: 'Footer navigation',
        backToMenu: 'Back to the menu',
    },

    common: {
        loading: 'Loading…',
        retry: 'Retry',
        dismiss: 'Dismiss',
        undo: 'Undo',
    },

    status: {
        open: 'Open now',
        live: 'Live',
        lastCall: 'Last call',
        soldOut: 'Sold out',
        closed: 'Closed',
        checking: 'Checking…',
    },

    service: {
        stale: "We couldn't load the latest service info. What you see may be out of date.",
    },

    // The home page hero. Each title has a {highlight} word drawn in the phase's accent color.
    hero: {
        title: {
            open: 'Accepting {highlight}',
            lastCall: 'Last {highlight}',
            soldOut: 'Sold {highlight}',
        },
        highlight: {
            open: 'orders',
            lastCall: 'call',
            soldOut: 'out',
        },
        closesAt: 'Closes {time}',
        openUntil: 'Open until {time}, or until we sell out.',
        lastCallUntil: 'Only {n} left. Open until {time}, or until we sell out.',
        soldOut: 'Every pizza is claimed for tonight.',
        nextService: 'Next drop: {date}, {times}.',
    },

    countdown: {
        heading: "Tonight's batch",
        ofTotal: 'of {n} left',
        allClaimed: 'all claimed',
        remainingSr: '{n} pizza remaining | {n} pizzas remaining',
        soldOutSr: 'Sold out',
        label: {
            open: 'Order now to reserve yours',
            lastCall: 'Almost gone!',
            soldOut: 'Sold out for tonight',
        },
    },

    steps: {
        label: 'How tonight works',
        claim: 'Claim up to {n}',
        claimAny: 'Claim yours',
        pay: 'Pay online',
        grab: 'Grab it hot',
    },

    sellouts: {
        title: 'Fastest sellouts',
        caption: 'Sold out in',
        tonight: 'Tonight',
        live: 'Live',
        final: 'Final',
        rankLabel: 'Rank {n}',
    },

    leaderboard: {
        title: 'Leaderboard',
        subtitle: 'The biggest pizza fans, by orders placed.',
        orders: '{n} order | {n} order | {n} orders',
        mystery: 'Mystery pizza fan',
        empty: 'No orders yet. Your name could be first on the board!',
        failed: "We couldn't load the leaderboard.",
        privacy: 'We only ever show a first name and last initial.',
    },

    pickup: {
        heading: 'Pickup at',
        only: 'Pickup only.',
        call: 'Call {phone}',
        directions: 'Get directions',
    },

    menu: {
        title: 'Menu',
        maxPerOrder: 'Max {n} pizza per order | Max {n} pizza per order | Max {n} pizzas per order',
        unavailable: 'Menu not available yet.',
        addToOrder: 'Add to order',
        addItem: 'Add {title} to your order',
        adding: 'Adding…',
        orderFull: 'Order full',
        orderFullItem: 'Your order has the most pizzas allowed',
        soldOut: 'Sold out',
        soldOutItem: 'Pizza is sold out for tonight',
        outOfStock: 'Out of stock',
        outOfStockItem: '{title} is out of stock',
        mostClaimed: 'Most claimed tonight',
        added: '{title} added to your order | {title} added to your order | {n} × {title} added to your order',
        viewOrder: 'View order',
    },

    // The home page "Your order" panel, the header button and the phone bar. No prices here.
    yourOrder: {
        title: 'Your order',
        label: 'Your order, no items | Your order, {n} item | Your order, {n} items',
        pizza: 'Pizza',
        upTo: 'Up to {n} per order',
        other: 'Other items',
        qty: '×{n}',
        removeOne: 'Remove one {title}',
        slots: '{n} of {max} pizzas in your order',
        empty: 'No pizza yet. Add one before they are gone.',
        emptySoldOut: 'Pizza is sold out for tonight.',
        checkout: 'Checkout',
    },

    closed: {
        soldOut: "We're sold out for tonight",
        closed: "We're closed right now",
        nextService: 'Next service',
        // Shown in place of the date when the next service is today; the card sets it in capitals
        tonight: 'Tonight!',
        noService: 'No service scheduled',
        checkBack: 'Check back soon for the next open window.',
        openingIn: 'Opening in',
        openingNow: 'Opening now…',
        // Each number sits above its unit word in a tile, so these are only the unit words
        units: {
            days: 'day | days',
            hours: 'hour | hours',
            minutes: 'minute | minutes',
            seconds: 'second | seconds',
        },
    },

    // Shown under the closed card, so new visitors know what to expect before a service opens.
    // The chips appear only when the next service is known.
    howItWorks: {
        title: 'How it works',
        intro: "We bake one small batch at a time, for pickup only. Here's how to get yours.",
        steps: {
            notify: {
                title: 'Get the heads-up',
                body: "We only open for short windows, not every day. Subscribe above and we'll email you when orders open.",
            },
            notifyScheduled: {
                title: 'Get the heads-up',
                body: "We only open for short windows. Subscribe above and we'll email you when this one starts.",
            },
            order: {
                title: 'Order and pay online',
                body: 'Pick your pizzas here and pay by card. Each order has a pizza limit, so more people get one.',
            },
            sellout: {
                title: 'Beat the sellout',
                body: 'Each batch is limited and goes first come, first served. A live counter shows how many are left.',
            },
            pickup: {
                title: 'Pick it up hot',
                body: "Pickup only, no delivery. Show your pickup code when you arrive and it's yours.",
            },
        },
        chips: {
            perOrder: 'Up to {n} per order | Up to {n} per order | Up to {n} per order',
            batch: '{n} pizza this time | {n} pizza this time | {n} pizzas this time',
        },
    },

    textAlerts: {
        prompt: "Get a text when we're next open.",
        phoneLabel: 'Mobile number',
        placeholder: '(555) 555-0123',
        submit: 'Text me',
        submitting: 'Signing up…',
        consent: 'By signing up you agree to get a text when we open for orders. Msg & data rates may apply. Msg frequency varies. Reply STOP to opt out, HELP for help.',
        success: 'Almost done! Check your texts and reply YES to confirm.',
        invalid: 'Enter a valid US mobile number.',
        tooMany: 'Too many signups from here. Please try again later.',
        failed: 'Something went wrong. Please try again.',
        orderPrompt: 'Want a text when we open next time?',
        orderButton: 'Text me when you open',
        orderSuccess: 'Check your texts at •••-{last4} and reply YES to confirm.',
        orderPending: 'Check your texts and reply YES to confirm your signup.',
        orderActive: "You're on the list! We'll text you when we open next.",
    },

    cart: {
        title: 'Your order',
        loading: 'Loading your order…',
        empty: 'Your order is empty.',
        addMore: 'Add more',
        unitPrice: '{price} × {qty}',
        decrease: 'Remove one {title}',
        increase: 'Add one {title}',
        remove: 'Remove',
        removeLabel: 'Remove {title} from your order',
        removed: '{title} removed from your order',
        total: 'Total',
        pay: 'Continue to payment · {total}',
        opening: 'Opening payment…',
        locked: 'Enter your card details below to finish paying, or cancel to change your order.',
        loadingPayment: 'Loading payment form…',
        cancel: 'Cancel payment',
        cancelling: 'Cancelling…',
    },

    note: {
        label: 'Note for the kitchen',
        count: '{count} / {max}',
        saving: 'Saving…',
        saved: 'Saved',
        failed: "Couldn't save your note. Please try again.",
    },

    errors: {
        notOpen: 'The shop is not open right now.',
        soldOut: 'Sorry, we are sold out.',
        checkoutInProgress: 'Payment is in progress for this cart. Continue to payment or cancel it first.',
        overLimit: 'You can order up to {n} pizza. | You can order up to {n} pizza. | You can order up to {n} pizzas.',
        overLimitUnknown: 'That is more pizzas than you can order.',
        itemUnavailable: '"{title}" is no longer available. Remove it to continue.',
        anItemUnavailable: 'An item is no longer available. Remove it to continue.',
        generic: 'Something went wrong. Please try again.',
    },

    cartNotice: {
        reset: 'Your previous service has ended, so your cart was emptied.',
    },

    order: {
        confirmingTitle: 'Confirming your order…',
        confirmingBody: 'This only takes a moment.',
        thanks: 'Thank you for your order!',
        paid: 'Your payment was received.',
        codeLabel: 'Your pickup code',
        codeHint: 'Give this number to our staff when you arrive.',
        readyText: "We'll text you when your order goes in the oven, and again when it's ready.",
        readyEmail: "We'll email you at {email} when your order goes in the oven, and again when it's ready.",
        eta: {
            wait: 'Ready in about {low}–{high} min',
            minutes: 'min',
            ahead: "You're next in line! | {n} order ahead of you | {n} orders ahead of you",
            oven: 'In the oven!',
            ovenHint: 'Head over now so it’s hot when you arrive.',
            ready: 'Ready at the window!',
            readyHint: 'Come grab it while it’s hot.',
        },
        receipt: 'A receipt was sent to {email}.',
        summary: 'Your order',
        line: '{qty} × {title}',
        subtotal: 'Subtotal',
        tax: 'Tax',
        total: 'Total',
        slowTitle: 'Still confirming your payment',
        slowBody: "This is taking longer than usual. Keep this page open, or check your email: your receipt and pickup code are sent as soon as payment is confirmed.",
        checkAgain: 'Check again',
        missingTitle: "We couldn't find that order",
        missingBody: 'If you were charged, your receipt email has your pickup code.',
    },

    push: {
        heading: 'Get a notification when we open',
        prompt: "We'll send an alert to this device each time we open.",
        enable: 'Turn on notifications',
        enabling: 'Turning on…',
        on: "Notifications are on. We'll alert this device when we open.",
        disable: 'Turn off',
        denied: 'Notifications are blocked for this site. Allow them in your browser or phone settings to get opening alerts.',
        failed: "Couldn't turn on notifications. Please try again.",
        install: {
            prompt: 'On iPhone, notifications work once Sellout Pizza is on your home screen:',
            step1: 'Tap the Share button {icon} at the bottom of Safari.',
            step2: 'Choose Add to Home Screen, then tap Add.',
            step3: 'Open Sellout Pizza from your home screen and tap Turn on notifications.',
            shareIcon: 'Share',
        },
    },
    about: {
        title: 'About Sellout Pizza',
        body: 'We bake a limited number of pizzas for each service. When they are gone, they are gone. Order online and pick up your pie hot from the oven.',
        findUs: 'Find us',
    },

    notFound: {
        title: 'Page not found',
        body: "We couldn't find the page you were looking for.",
    },
}
