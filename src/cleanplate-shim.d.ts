/**
 * Type shim for CleanPlate 1.0.0-beta.9.
 *
 * The package's shipped `dist/index.d.ts` re-exports from "./index.js", which TypeScript resolves back to
 * itself — every export degrades to `any`. This ambient declaration restores the real component typings by
 * pointing at the per-component declaration files that ship in the same package. CleanPlate is NOT patched.
 * Remove this file once an upstream release fixes `dist/index.d.ts` (see DECISIONS.md).
 */
declare module "cleanplate" {
  import AppShell from "cleanplate/dist/components/app-shell";
  import Typography from "cleanplate/dist/components/typography";
  import Modal from "cleanplate/dist/components/modal";
  import ConfirmDialog from "cleanplate/dist/components/confirm-dialog";
  import Button from "cleanplate/dist/components/button";
  import FormControls from "cleanplate/dist/components/form-controls";
  import Dropdown from "cleanplate/dist/components/dropdown";
  import Badge from "cleanplate/dist/components/badge";
  import Icon from "cleanplate/dist/components/icon";
  import Container from "cleanplate/dist/components/container";
  import Alert from "cleanplate/dist/components/alert";
  import Toast from "cleanplate/dist/components/toast";
  import Header from "cleanplate/dist/components/header";
  import Footer from "cleanplate/dist/components/footer";
  import FeedbackState from "cleanplate/dist/components/feedback-state";
  import MenuList from "cleanplate/dist/components/menu-list";
  import Spinner from "cleanplate/dist/components/spinner";
  import Statistic from "cleanplate/dist/components/statistic";
  import Accordion from "cleanplate/dist/components/accordion";
  import Drawer from "cleanplate/dist/components/drawer";
  export {
    AppShell, Typography, Modal, ConfirmDialog, Button, FormControls, Dropdown, Badge, Icon, Container,
    Alert, Toast, Header, Footer, FeedbackState, MenuList, Spinner, Statistic, Accordion, Drawer,
  };
  export type { ToastRefHandle, ToastMessage } from "cleanplate/dist/components/toast/Toast";
}
