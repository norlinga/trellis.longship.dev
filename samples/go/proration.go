// Package billing computes prorated charges for mid-cycle plan changes.
package billing

import (
	"errors"
	"time"
)

// ErrInvalidPeriod is returned when a period's End precedes its Start.
var ErrInvalidPeriod = errors.New("billing: period end precedes start")

// Money is a count of minor units (e.g. cents) in a single currency.
type Money int64

// Period is the billing window a proration is computed against.
type Period struct {
	Start time.Time
	End   time.Time
}

// Proration computes the amount owed when a subscription changes plan
// partway through a billing period. Time enters through now so the unit
// stays pure and testable.
type Proration struct {
	now func() time.Time
}

// Calculate returns the amount owed for the remainder of period when
// moving from oldPlan to newPlan. A negative result is a credit.
func (p Proration) Calculate(period Period, oldPlan, newPlan Money) (Money, error) {
	if period.End.Before(period.Start) {
		return 0, ErrInvalidPeriod
	}
	elapsed := p.now().Sub(period.Start).Seconds()
	total := period.End.Sub(period.Start).Seconds()
	remaining := 1 - elapsed/total
	delta := float64(newPlan-oldPlan) * remaining
	return Money(roundHalfUp(delta)), nil
}
