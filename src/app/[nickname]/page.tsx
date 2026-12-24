import { notFound, redirect } from "next/navigation";
import { findUserByNickname } from "@/features/auth/lib/auth-repository";
import {
  buildPublicProfilePath,
  normalizeNickname,
} from "@/features/auth/lib/profile";

type LegacyPublicProfilePageProps = {
  params: Promise<{
    nickname: string;
  }>;
};

export default async function LegacyPublicProfilePage({
  params,
}: LegacyPublicProfilePageProps) {
  const { nickname: rawNickname } = await params;
  const normalizedNickname = normalizeNickname(rawNickname);

  if (!normalizedNickname) {
    notFound();
  }

  const profileUser = await findUserByNickname(normalizedNickname);
  const publicProfilePath = buildPublicProfilePath(profileUser);

  if (!publicProfilePath) {
    notFound();
  }

  redirect(publicProfilePath);
}
