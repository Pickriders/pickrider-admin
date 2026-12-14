"use client";

import { motion } from "framer-motion";

import { WarningIcon } from "@/components/svg/WarningIcon";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/AlertDialog";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useQueryModal } from "@/hooks";
import { useAuth } from "@/hooks/useAuth";

export const LogoutModal = () => {
  const { closeModal, isOpen } = useQueryModal([{ key: "logout", value: true }]);
  const { logout } = useAuth();

  return (
    <AlertDialog open={isOpen}>
      <AlertDialogContent className="text-center w-[25rem]">
        <AlertDialogDescription />
        <div className="grid place-items-center">
          <motion.span
            animate={{
              rotate: ["0", "25deg", "-25deg", "25deg", "-25deg", "0deg"],
            }}
            transition={{
              duration: 0.3,
              repeat: 2,
              repeatType: "reverse",
            }}
            className="inline-block"
          >
            <WarningIcon />
          </motion.span>
          <AlertDialogTitle className="text-danger mt-1 font-semibold">Log out!</AlertDialogTitle>
        </div>

        <div>
          <p className="text-xs font-bold text-ink">Are you sure you want to log out?</p>
          <p className="text-xs text-ink-muted font-semibold">
            Login details would be required when you want to log back in.{" "}
          </p>
        </div>
        <AlertDialogFooter className="justify-center">
          <PrimaryButton onClick={closeModal} variant="outline" className="w-[9rem]">
            Cancel
          </PrimaryButton>
          <PrimaryButton variant="destructive" className="w-[9rem]" onClick={logout}>
            Log out
          </PrimaryButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
