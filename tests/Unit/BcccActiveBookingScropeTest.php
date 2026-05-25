<?php

use App\Models\Booking;
use App\Models\BookingPayment;
use App\Services\BookingService as BookingLifecycleService;
use App\Support\ActiveVenueCatalog;
use App\Support\BcccBookingPolicyCatalog;
use App\Support\MiceReportCatalog;
use App\Support\VenuePackageCatalog;
use Illuminate\Support\Carbon;

it('limits the active public booking catalog to the five approved charge choices', function () {
    $keys = ActiveVenueCatalog::activeKeys();
    sort($keys);

    expect($keys)->toBe([
        'board_room',
        'full_hall',
        'led_wall',
        'main_hall',
        'vip_lounge',
    ]);
});

it('rejects unavailable ordinance or support spaces as selectable booking charges', function () {
    foreach ([
        'Lobby Receiving Room',
        'Basement Function Room',
        'Basement Hall - Half',
        'Whole Basement',
        'Shop Rentals',
        'Catering Maintenance Fee',
        'Air Conditioning',
        'Stationery Kit',
        'Ordinance Special Package',
    ] as $label) {
        expect(ActiveVenueCatalog::isSelectableLabel($label))->toBeFalse($label . ' must not be selectable.');
    }
});

it('keeps active package combinations within the approved five choices', function () {
    $active = ActiveVenueCatalog::activeKeys();

    foreach (VenuePackageCatalog::defaults() as $package) {
        foreach ($package['area_keys'] as $areaKey) {
            expect($active)->toContain($areaKey);
        }
    }
});

it('keeps discounts private until final computation policy stage', function () {
    expect(BcccBookingPolicyCatalog::finalConfirmationNotice())
        ->toHaveKey('discount_privacy');
});

it('keeps MICE fixed fields aligned with BCCC report requirements', function () {
    expect(MiceReportCatalog::EVENT_CENTER_NAME)->toBe('BAGUIO CONVENTION AND CULTURAL CENTER')
        ->and(MiceReportCatalog::FUNCTION_HALLS_COUNT)->toBe(1)
        ->and(MiceReportCatalog::FUNCTION_HALL_CAPACITY)->toBe(4000)
        ->and(MiceReportCatalog::countries())->toContain('Philippines');
});

function automaticBookingDecision(array $bookingAttributes, array $payments = []): array
{
    $booking = new class extends Booking
    {
        protected $dateFormat = 'Y-m-d H:i:s';

        public function loadMissing($relations): static
        {
            return $this;
        }
    };

    $booking->forceFill(array_merge([
        'booking_status' => 'pending',
        'payment_status' => 'unpaid',
        'payment_meta' => ['grand_total' => 1000],
        'booking_date_from' => Carbon::now()->addDays(10),
        'booking_date_to' => Carbon::now()->addDays(11),
    ], $bookingAttributes));

    $booking->setRelation('bookingServices', collect());
    $booking->setRelation('payments', collect($payments));

    $method = new ReflectionMethod(BookingLifecycleService::class, 'determineAutomaticBookingDecision');
    $method->setAccessible(true);

    return $method->invoke(new BookingLifecycleService(), $booking);
}

it('keeps unpaid client submissions pending instead of pencil booked', function () {
    $decision = automaticBookingDecision([
        'booking_status' => 'pending',
    ]);

    expect($decision['status'])->toBe('pending');
});

it('moves bookings with submitted payment proofs to for review', function () {
    $decision = automaticBookingDecision([
        'booking_status' => 'pending',
    ], [
        bookingPaymentRecord('pending', 500),
    ]);

    expect($decision['status'])->toBe('for_review');
});

it('confirms bookings after payment is confirmed', function () {
    $decision = automaticBookingDecision([
        'booking_status' => 'pending',
    ], [
        bookingPaymentRecord('approved', 500),
    ]);

    expect($decision['status'])->toBe('confirmed');
});

it('completes confirmed bookings after the event schedule passes', function () {
    $decision = automaticBookingDecision([
        'booking_status' => 'confirmed',
        'booking_date_from' => Carbon::now()->subDays(3),
        'booking_date_to' => Carbon::now()->subDay(),
    ], [
        bookingPaymentRecord('approved', 500),
    ]);

    expect($decision['status'])->toBe('completed');
});

it('closes EVE when it is the only remaining open block', function () {
    $blocks = eveOnlyBlocks();

    $method = new ReflectionMethod(BookingLifecycleService::class, 'closeEveOnlyAvailability');
    $method->setAccessible(true);

    $result = $method->invoke(new BookingLifecycleService(), $blocks);

    expect($result['EVE']['is_available'])->toBeFalse()
        ->and($result['EVE']['blocked'])->toBeTrue()
        ->and($result['EVE']['reason'])->toContain('Evening extension');
});

it('closes numeric EVE-only block payloads from package availability', function () {
    $blocks = array_values(eveOnlyBlocks());

    $method = new ReflectionMethod(BookingLifecycleService::class, 'closeEveOnlyAvailability');
    $method->setAccessible(true);

    $result = $method->invoke(new BookingLifecycleService(), $blocks);

    expect($result[2]['key'])->toBe('EVE')
        ->and($result[2]['is_available'])->toBeFalse()
        ->and($result[2]['blocked'])->toBeTrue();
});

function bookingPaymentRecord(string $status, float $amount): BookingPayment
{
    $payment = new class extends BookingPayment
    {
        protected $dateFormat = 'Y-m-d H:i:s';
    };

    $payment->forceFill([
        'status' => $status,
        'amount' => $amount,
    ]);

    return $payment;
}

function eveOnlyBlocks(): array
{
    return [
        'AM' => [
            'key' => 'AM',
            'is_available' => false,
            'isAvailable' => false,
            'booked' => true,
            'blocked' => false,
            'reason' => 'Reserved',
        ],
        'PM' => [
            'key' => 'PM',
            'is_available' => false,
            'isAvailable' => false,
            'booked' => true,
            'blocked' => false,
            'reason' => 'Reserved',
        ],
        'EVE' => [
            'key' => 'EVE',
            'is_available' => true,
            'isAvailable' => true,
            'booked' => false,
            'blocked' => false,
            'reason' => null,
        ],
    ];
}
