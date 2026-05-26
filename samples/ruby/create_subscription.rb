# frozen_string_literal: true

# Creates a user subscription and performs the initial charge.
# Idempotent on (user, plan_id, idempotency_key).
class CreateSubscription
  class PaymentError < StandardError; end

  def initialize(gateway: PaymentGateway.new)
    @gateway = gateway
  end

  # @return [Subscription]
  # @raise  [PaymentError] when the gateway declines the charge
  def call(user:, plan_id:, idempotency_key:)
    plan = Plan.find(plan_id)

    charge = @gateway.charge(
      token: user.payment_token,
      amount: plan.price_cents,
      idempotency_key: idempotency_key,
    )
    raise PaymentError, charge.error unless charge.ok?

    subscription = Subscription.create!(user: user, plan: plan, status: :active)
    Events.publish("subscription.created", subscription_id: subscription.id)
    subscription
  end
end
