import {
  Args,
  Field,
  Float,
  Int,
  ObjectType,
  Query,
  Resolver,
} from '@nestjs/graphql';
import { PrismaService } from './prisma/prisma.service.js';

@ObjectType('Account')
class WalletAccount {
  @Field(() => Int)
  id!: number;

  @Field()
  currency!: string;

  @Field(() => Float)
  balance!: number;

  @Field(() => Float)
  available!: number;
}

@ObjectType('User')
class WalletUser {
  @Field()
  name!: string;

  @Field(() => [WalletAccount])
  accounts!: WalletAccount[];
}

@Resolver()
export class AppResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => String)
  ping(): string {
    return 'pong';
  }

  @Query(() => WalletUser, { nullable: true })
  async user(
    @Args('name', { type: () => String }) name: string,
  ): Promise<WalletUser | null> {
    const user = await this.prisma.$transaction(
      (tx) =>
        tx.user.findFirst({
          where: { name },
          orderBy: { id: 'asc' },
          include: {
            accounts: {
              orderBy: { id: 'asc' },
              include: {
                incoming: true,
                outgoing: {
                  include: {
                    children: {
                      select: { status: true },
                    },
                  },
                },
              },
            },
          },
        }),
      { isolationLevel: 'RepeatableRead' },
    );

    if (!user) {
      return null;
    }

    return {
      name: user.name,
      accounts: user.accounts.map((account) => {
        let balance = 0;
        let held = 0;

        for (const transaction of account.incoming) {
          if (transaction.status === 'COMPLETED') {
            balance += Math.round(transaction.amount * 100);
          }
        }

        for (const transaction of account.outgoing) {
          const amount = Math.round(transaction.amount * 100);

          if (transaction.status === 'COMPLETED') {
            balance -= amount;
          }

          if (transaction.status === 'HELD') {
            const closed = transaction.children.some(
              (child) =>
                child.status === 'COMPLETED' || child.status === 'FAILED',
            );

            if (!closed) {
              held += amount;
            }
          }
        }

        return {
          id: account.id,
          currency: account.currency,
          balance: balance / 100,
          available: (balance - held) / 100,
        };
      }),
    };
  }
}
